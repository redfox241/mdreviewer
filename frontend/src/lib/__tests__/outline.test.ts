import { describe, expect, it } from "vitest";
import { extractOutline, activeOutlineIndex, slugify } from "../outline";

describe("outline", () => {
  it("ignores headings inside fenced code and front matter", () => {
    const source = `---
title: test
---

# 真标题

\`\`\`md
# 假标题
\`\`\`

## 第二节 ##
`;
    const outline = extractOutline(source);
    expect(outline).toHaveLength(2);
    expect(outline[0].text).toBe("真标题");
    expect(outline[0].line).toBe(5);
    expect(outline[1].text).toBe("第二节");
  });

  it("deduplicates heading ids in document order", () => {
    const outline = extractOutline("# 重复\n\n# 重复\n\n# 重复\n");
    expect(outline.map((item) => item.id)).toEqual([
      "重复",
      "重复-2",
      "重复-3",
    ]);
  });

  it("strips inline formatting before slugging", () => {
    expect(slugify("**粗体** 与 `代码` 和 [链接](https://x.dev)")).toBe(
      "粗体-与-代码-和-链接",
    );
  });

  it("finds the heading containing a line", () => {
    const outline = extractOutline("# A\n\n文字\n\n## B\n\n文字\n");
    expect(activeOutlineIndex(outline, 1)).toBe(0);
    expect(activeOutlineIndex(outline, 4)).toBe(0);
    expect(activeOutlineIndex(outline, 5)).toBe(1);
  });
});
