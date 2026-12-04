import { describe, expect, it } from "vitest";
import { isMarkdownPath, resolvePath } from "../paths";
import { countWords } from "../words";

describe("paths", () => {
  it("resolves relative paths against the document folder", () => {
    expect(resolvePath("/notes/daily", "img/a.png")).toBe(
      "/notes/daily/img/a.png",
    );
    expect(resolvePath("/notes/daily", "../img/a.png")).toBe("/notes/img/a.png");
    expect(resolvePath("/notes", "/absolute/a.png")).toBe("/absolute/a.png");
    expect(resolvePath("/notes", "./a.md")).toBe("/notes/a.md");
  });

  it("leaves remote URLs alone", () => {
    expect(resolvePath("/notes", "https://x.dev/a.png")).toBe(
      "https://x.dev/a.png",
    );
  });

  it("recognizes markdown-ish files", () => {
    expect(isMarkdownPath("/a/b.md")).toBe(true);
    expect(isMarkdownPath("/a/b.markdown")).toBe(true);
    expect(isMarkdownPath("/a/b.png")).toBe(false);
    expect(isMarkdownPath("/a/b.md#section")).toBe(true);
  });
});

describe("word count", () => {
  it("counts CJK characters and Latin words", () => {
    expect(countWords("你好世界 hello world")).toBe(6);
    expect(countWords("")).toBe(0);
  });

  it("ignores fenced code and markers", () => {
    const text = "# 标题\n\n```ts\nconst x = 1;\n```\n\n正文";
    expect(countWords(text)).toBe(4);
  });
});
