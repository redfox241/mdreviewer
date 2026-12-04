import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../markdown";

describe("renderMarkdown", () => {
  it("renders GFM tables and task lists", () => {
    const { html } = renderMarkdown(
      "| A | B |\n| --- | --- |\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n",
    );
    expect(html).toContain("<table");
    expect(html).toContain("<td>1</td>");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("checked");
  });

  it("renders inline and block math with KaTeX", () => {
    const { html } = renderMarkdown("行内 $x^2$ 结束\n\n$$\na^2+b^2=c^2\n$$\n");
    expect(html).toContain('class="katex"');
    expect(html).toContain("katex-display");
  });

  it("leaves mermaid fences for the async renderer", () => {
    const { html } = renderMarkdown(
      "```mermaid\nflowchart LR\n  A --> B\n```\n",
    );
    expect(html).toContain('class="diagram"');
    expect(html).toContain("data-mermaid=");
    expect(html).not.toContain("<code");
  });

  it("highlights fenced code and adds source lines", () => {
    const { html } = renderMarkdown("# 标题\n\n```ts\nconst x = 1;\n```\n");
    expect(html).toContain('data-line="1"');
    expect(html).toContain('class="hljs language-ts"');
    expect(html).toContain("hljs-keyword");
  });

  it("strips dangerous HTML", () => {
    const { html } = renderMarkdown(
      '<script>alert(1)</script><img src="x" onerror="alert(1)">',
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
  });

  it("resolves relative images through the local asset endpoint", () => {
    const { html } = renderMarkdown("![x](img/a.png)", {
      docDir: "/notes",
    });
    expect(html).toContain("/__local?path=%2Fnotes%2Fimg%2Fa.png");
    expect(html).toContain('loading="lazy"');
  });

  it("produces heading ids that match the outline", () => {
    const source = "# 欢迎 使用\n\n## 第二节\n";
    const { html, outline } = renderMarkdown(source);
    expect(outline.map((item) => item.id)).toEqual(["欢迎-使用", "第二节"]);
    expect(html).toContain('id="欢迎-使用"');
    expect(html).toContain('id="第二节"');
  });

  it("uses MathML for self-contained exports", () => {
    const { html } = renderMarkdown("$x^2$", { forExport: true });
    expect(html).toContain("<math");
    expect(html).toContain("<annotation");
    expect(html).not.toContain("katex-display");
  });
});
