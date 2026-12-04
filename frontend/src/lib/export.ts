import previewCss from "../styles/preview.css?raw";
import tokensCss from "../styles/tokens.css?raw";
import { renderMarkdown } from "./markdown";
import { replaceDiagramsWithSVG } from "./mermaid";
import type { Preferences } from "./types";

export interface ExportOptions {
  title: string;
  docDir: string;
  dark: boolean;
  prefs: Preferences;
}

const fontMap: Record<Preferences["previewFont"], string> = {
  serif:
    '"Literata", "Songti SC", "Noto Serif SC", Georgia, "Times New Roman", serif',
  sans: '"IBM Plex Sans", "PingFang SC", "Noto Sans SC", "Helvetica Neue", sans-serif',
  mono: '"JetBrains Mono", "SFMono-Regular", Menlo, "Courier New", monospace',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function exportStandaloneHTML(
  source: string,
  options: ExportOptions,
): Promise<string> {
  const rendered = renderMarkdown(source, {
    docDir: options.docDir,
    forExport: true,
  });
  const withDiagrams = await replaceDiagramsWithSVG(
    rendered.html,
    options.dark,
  );
  const withImages = await inlineLocalImages(withDiagrams);

  const proseStyle = [
    `--prose-font:${fontMap[options.prefs.previewFont].replace(/"/g, "'")}`,
    `--prose-size:${options.prefs.fontSize}px`,
    `--prose-leading:${options.prefs.lineHeight}`,
    `--prose-measure:${options.prefs.measure}ch`,
  ].join(";");

  return `<!doctype html>
<html lang="zh-CN" data-theme="${options.dark ? "dark" : "light"}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="generator" content="mdreviewer" />
<title>${escapeHtml(options.title)}</title>
<style>
${tokensCss}

:root {
  --font-serif: ${fontMap.serif};
  --font-sans: ${fontMap.sans};
  --font-mono: ${fontMap.mono};
  --font-ui: ${fontMap.sans};
}

* { box-sizing: border-box; }

html { background: var(--surface); }

body {
  margin: 0;
  padding: 72px 28px 120px;
  background: var(--surface);
  color: var(--ink);
}

.export-shell {
  width: 100%;
  max-width: calc(var(--prose-measure, 72ch) + 4px);
  margin: 0 auto;
}

${previewCss}

.prose {
  max-width: var(--prose-measure, 72ch);
}

.prose .code-copy { display: none; }

@media (max-width: 720px) {
  body { padding: 40px 20px 80px; }
}

@media print {
  @page { size: A4; margin: 20mm 18mm; }
  :root,
  :root[data-theme="dark"] {
    color-scheme: light;
    --bg: #ffffff;
    --surface: #ffffff;
    --surface-raised: #ffffff;
    --surface-sunken: #f6f5f2;
    --ink: #111111;
    --ink-2: #333333;
    --ink-3: #555555;
    --line: #dddddd;
    --line-strong: #bbbbbb;
    --accent: #2c5140;
    --accent-soft: #eef2ec;
    --proof: #8c3a29;
    --code-bg: #f6f5f2;
  }
  html, body { background: #fff; }
  body { padding: 0; }
  .prose { max-width: none; font-size: 11.5pt; }
  .prose .code-copy { display: none; }
  .prose a { color: inherit; }
  .prose .code-block,
  .prose .diagram,
  .prose blockquote { break-inside: avoid; }
  .prose h1, .prose h2, .prose h3 { break-after: avoid; }
}
</style>
</head>
<body>
<main class="export-shell">
<article class="prose" style="${proseStyle}">
${withImages}
</article>
</main>
</body>
</html>
`;
}

async function inlineLocalImages(html: string): Promise<string> {
  if (!html.includes("__local")) return html;
  const template = document.createElement("template");
  template.innerHTML = html;
  const images = Array.from(
    template.content.querySelectorAll<HTMLImageElement>("img"),
  ).filter((img) => img.getAttribute("src")?.startsWith("/__local"));

  await Promise.all(
    images.map(async (img) => {
      const src = img.getAttribute("src");
      if (!src) return;
      try {
        const response = await fetch(src);
        if (!response.ok) return;
        const blob = await response.blob();
        if (blob.size > 12 * 1024 * 1024) return;
        img.setAttribute("src", await blobToDataURL(blob));
      } catch {
        /* a missing image should not fail the whole export */
      }
    }),
  );

  return template.innerHTML;
}

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
