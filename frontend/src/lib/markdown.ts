import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import taskLists from "markdown-it-task-lists";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import css from "highlight.js/lib/languages/css";
import diff from "highlight.js/lib/languages/diff";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import python from "highlight.js/lib/languages/python";
import rust from "highlight.js/lib/languages/rust";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import katex from "katex";
import DOMPurify from "dompurify";
import { localAssetURL } from "./bridge";
import { extractOutline, slugify } from "./outline";
import { isRemote, resolvePath } from "./paths";
import type { OutlineItem } from "./types";

export interface RenderOptions {
  docDir?: string;
  forExport?: boolean;
  [key: string]: unknown;
}

export interface RenderResult {
  html: string;
  outline: OutlineItem[];
}

for (const [name, language] of Object.entries({
  bash,
  c,
  cpp,
  css,
  diff,
  go,
  java,
  javascript,
  json,
  markdown,
  python,
  rust,
  sql,
  typescript,
  xml,
  yaml,
})) {
  hljs.registerLanguage(name, language);
}

const LINE_TYPES = new Set([
  "heading_open",
  "paragraph_open",
  "blockquote_open",
  "bullet_list_open",
  "ordered_list_open",
  "list_item_open",
  "table_open",
  "hr",
  "math_block",
  "fence",
]);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mathInline(state: any, silent: boolean): boolean {
  const start = state.pos;
  if (state.src.charCodeAt(start) !== 0x24) return false;
  if (state.src.charCodeAt(start + 1) === 0x24) return false;
  const max = state.posMax;
  let pos = start + 1;
  let found = false;
  while (pos < max) {
    const ch = state.src[pos];
    if (ch === "\\") {
      pos += 2;
      continue;
    }
    if (ch === "\n") return false;
    if (ch === "$") {
      found = true;
      break;
    }
    pos += 1;
  }
  if (!found) return false;
  const content = state.src.slice(start + 1, pos);
  if (!content.trim()) return false;
  if (content !== content.trim()) return false;
  if (content.startsWith("$") || content.endsWith("$")) return false;

  if (!silent) {
    const token = state.push("math_inline", "math", 0);
    token.markup = "$";
    token.content = content;
  }
  state.pos = pos + 1;
  return true;
}

function mathBlock(
  state: any,
  startLine: number,
  endLine: number,
  silent: boolean,
): boolean {
  let pos = state.bMarks[startLine] + state.tShift[startLine];
  let max = state.eMarks[startLine];
  if (pos + 2 > max) return false;
  if (state.src.slice(pos, pos + 2) !== "$$") return false;
  pos += 2;

  let firstLine = state.src.slice(pos, max);
  if (silent) return true;

  let found = false;
  let lastLine = "";
  let next = startLine;

  if (firstLine.trimEnd().endsWith("$$")) {
    firstLine = firstLine.trimEnd().slice(0, -2);
    found = true;
  }

  for (; !found; ) {
    next += 1;
    if (next >= endLine) break;
    pos = state.bMarks[next] + state.tShift[next];
    max = state.eMarks[next];
    if (pos < max && state.sCount[next] < state.blkIndent) break;
    const line = state.src.slice(pos, max);
    if (line.trimEnd().endsWith("$$")) {
      lastLine = line.trimEnd().slice(0, -2);
      found = true;
    }
  }

  if (!found && next >= endLine) {
    return false;
  }

  state.line = next + 1;
  const token = state.push("math_block", "math", 0);
  token.block = true;
  token.content =
    (firstLine.trim() ? firstLine + "\n" : "") +
    state.getLines(startLine + 1, next, state.tShift[startLine], true) +
    (lastLine.trim() ? "\n" + lastLine : "");
  token.map = [startLine, state.line];
  token.markup = "$$";
  return true;
}

function createRenderer() {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    breaks: false,
    highlight: null,
  });

  md.use(footnote);
  md.use(taskLists, { enabled: false, label: false });

  md.inline.ruler.after("escape", "math_inline", (state, silent) =>
    mathInline(state, silent),
  );
  md.block.ruler.before(
    "fence",
    "math_block",
    (state, startLine, endLine, silent) =>
      mathBlock(state, startLine, endLine, silent),
    { alt: ["paragraph", "reference", "blockquote", "list"] },
  );

  // Attach source line numbers so the preview can follow the editor.
  md.core.ruler.push("line_attrs", (state) => {
    for (const token of state.tokens) {
      if (!token.map || !LINE_TYPES.has(token.type)) continue;
      if (token.type === "fence" || token.type === "math_block") continue;
      if (token.nesting === -1) continue;
      token.attrSet("data-line", String(token.map[0] + 1));
    }
    // Tables get their data-line on the scroll wrapper instead.
    for (const token of state.tokens) {
      if (token.type === "table_open") {
        token.attrJoin("class", "md-table");
      }
    }
  });

  // Stable heading ids, using the same slug logic as the outline.
  md.core.ruler.push("heading_ids", (state) => {
    const used = new Set<string>();
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i += 1) {
      if (tokens[i].type !== "heading_open") continue;
      const inline = tokens[i + 1];
      const text = inline?.content ?? "";
      let base = slugify(text) || `section-${i + 1}`;
      if (used.has(base)) {
        let index = 2;
        while (used.has(`${base}-${index}`)) index += 1;
        base = `${base}-${index}`;
      }
      used.add(base);
      tokens[i].attrSet("id", base);
    }
  });

  md.renderer.rules.fence = (tokens, idx, _options, env: RenderOptions = {}) => {
    const token = tokens[idx];
    const info = token.info.trim();
    const lang = info.split(/\s+/)[0] ?? "";
    const line = token.map ? token.map[0] + 1 : 0;

    if (lang.toLowerCase() === "mermaid") {
      if (env?.forExport) {
        return `<div class="diagram" data-line="${line}" data-mermaid="${encodeURIComponent(
          token.content,
        )}"></div>`;
      }
      return `<div class="diagram" data-line="${line}" data-mermaid="${encodeURIComponent(
        token.content,
      )}"><div class="diagram-loading">正在绘制图表…</div></div>`;
    }

    let body = "";
    if (lang && hljs.getLanguage(lang)) {
      try {
        body = hljs.highlight(token.content, {
          language: lang,
          ignoreIllegals: true,
        }).value;
      } catch {
        body = escapeHtml(token.content);
      }
    } else {
      body = escapeHtml(token.content);
    }

    return `<figure class="code-block" data-line="${line}"><figcaption><span class="code-lang">${escapeHtml(
      lang || "text",
    )}</span><button class="code-copy" type="button" data-copy>复制</button></figcaption><pre><code class="hljs${
      lang ? ` language-${escapeHtml(lang)}` : ""
    }">${body}</code></pre></figure>`;
  };

  md.renderer.rules.math_inline = (tokens, idx, _options, env: RenderOptions = {}) =>
    katex.renderToString(tokens[idx].content, {
      throwOnError: false,
      displayMode: false,
      output: env?.forExport ? "mathml" : "htmlAndMathml",
      strict: "ignore",
      trust: false,
    });

  md.renderer.rules.math_block = (tokens, idx, _options, env: RenderOptions = {}) => {
    const line = tokens[idx].map ? tokens[idx].map![0] + 1 : 0;
    return `<div class="math-block" data-line="${line}">${katex.renderToString(
      tokens[idx].content,
      {
        throwOnError: false,
        displayMode: true,
        output: env?.forExport ? "mathml" : "htmlAndMathml",
        strict: "ignore",
        trust: false,
      },
    )}</div>`;
  };

  const defaultTableOpen = md.renderer.rules.table_open;
  md.renderer.rules.table_open = (tokens, idx, options, env, self) => {
    const line = tokens[idx].map ? tokens[idx].map![0] + 1 : 0;
    const table = defaultTableOpen
      ? defaultTableOpen(tokens, idx, options, env as never, self)
      : self.renderToken(tokens, idx, options);
    return `<div class="table-wrap" data-line="${line}">${table}`;
  };
  md.renderer.rules.table_close = () => "</table></div>";

  const defaultImage = md.renderer.rules.image;
  md.renderer.rules.image = (tokens, idx, options, env: RenderOptions = {}, self) => {
    const token = tokens[idx];
    const srcAttr = token.attrGet("src");
    const src = typeof srcAttr === "string" ? srcAttr : null;
    if (src && !isRemote(src) && !src.startsWith("data:")) {
      const dir = env?.docDir ?? "/";
      token.attrSet("src", localAssetURL(resolvePath(dir, src)));
    }
    token.attrSet("loading", "lazy");
    if (defaultImage) {
      return defaultImage(tokens, idx, options, env as never, self);
    }
    return self.renderToken(tokens, idx, options);
  };

  return md;
}

const md = createRenderer();

const purifyConfig = {
  ADD_ATTR: [
    "data-line",
    "data-mermaid",
    "data-copy",
    "target",
    "loading",
    "encoding",
    "xmlns",
  ],
  ADD_TAGS: [
    "math",
    "semantics",
    "annotation",
    "mrow",
    "mi",
    "mn",
    "mo",
    "msup",
    "msub",
    "msubsup",
    "mfrac",
    "msqrt",
    "mroot",
    "mtext",
    "mspace",
    "mover",
    "munder",
    "munderover",
    "mtable",
    "mtr",
    "mtd",
    "mstyle",
    "merror",
    "mpadded",
    "mphantom",
    "menclose",
    "mmultiscripts",
    "mprescripts",
    "none",
    "ms",
    "mfenced",
  ],
  ALLOW_DATA_ATTR: true,
};

function sanitize(html: string): string {
  return DOMPurify.sanitize(html, purifyConfig);
}

export function renderMarkdown(
  source: string,
  options: RenderOptions = {},
): RenderResult {
  const env: RenderOptions = {
    docDir: options.docDir,
    forExport: options.forExport,
  };
  const html = sanitize(md.render(source, env as never));
  return { html, outline: extractOutline(source) };
}

/** Render only the HTML. Kept separate for export, which needs async diagrams. */
export function renderHTML(
  source: string,
  options: RenderOptions = {},
): string {
  return renderMarkdown(source, options).html;
}
