import type { DocumentFile, TreeNode } from "./types";

const welcome = `# 欢迎使用 mdreviewer

这是一个本地优先的 Markdown 编辑器。左边写原稿，右边看它成为一篇文档。

## 从三件小事开始

- 打开一个 **.md** 文件，或者直接把文件拖进窗口
- 按 \`⌘S\` 保存，按 \`⌘⇧S\` 另存为
- 按 \`⌘O\` 打开文件，按 \`⌘W\` 关闭标签

没有账号，没有云端，也不会把稿子传出去。所有内容只落在你自己的磁盘上。

## 它认得的 Markdown

| 能力 | 写法 | 说明 |
| --- | --- | --- |
| 表格 | 列与列 | GitHub 风格 |
| 任务 | \`- [x] 完成\` | 复选框可读 |
| 脚注 | \`[^1]\` | 文末注释 |
| 公式 | \`$E = mc^2$\` | KaTeX 渲染 |
| 图表 | mermaid 代码块 | 流程图、时序图 |

任务列表：

- [x] 打开一份旧稿
- [x] 检查标题层级
- [ ] 把结论再写短一点

## 公式不该是截图

行内公式像 $a^2 + b^2 = c^2$ 这样自然出现；块级公式也可以安静地占一行：

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

## 图也能写在正文里

\`\`\`mermaid
flowchart LR
  A[原稿] --> B{预览}
  B -->|满意| C[导出 HTML]
  B -->|还要改| A
\`\`\`

## 一段代码

\`\`\`ts
type Draft = { body: string; dirty: boolean };

const save = async (draft: Draft) => {
  await writeFile(draft.body);
  draft.dirty = false;
};
\`\`\`

> 写作是把想法整理成句子，排版是让句子被认真读完。

脚注示例：[^note]

[^note]: 脚注会出现在文章末尾，适合放补充说明，而不是另一个论点。

---

*这份示例不会自动保存。想留下修改，按 \`⌘S\` 或另存为。*
`;

const typography = `# 长文的呼吸

排版不是装饰。它决定一段文字是让人愿意读下去，还是读三行就想关掉。

## 行宽

一行太长，眼睛回到下一行时容易迷路；一行太短，节奏又会被不断打断。中文正文的舒适区通常在 30 到 40 个字之间，西文大约 60 到 75 个字符。mdreviewer 默认按 72 个字符左右排版，你可以在设置里微调。

> 好的版面不会让人注意到版面本身。它只是让阅读顺滑地发生。

## 行距与段落

行距太紧，汉字会挤在一起；太松，句子之间失去联系。正文默认 1.75 倍行距，段落之间留出一行的空隙。标题与正文之间需要更大的呼吸，但又不能大到让标题脱离它所属的段落。

### 三层标题足够用了

大多数文章只需要一级、二级和三级标题。再往下分，说明结构已经开始依赖编号，而不是依赖内容本身的层次。

## 强调

**粗体**适合标记结论或关键词，*斜体*适合语气上的轻微停顿。两者都不该在一段里反复出现——当所有东西都被强调，就没有东西被强调。

行内代码 \`npm run dev\` 用来标记命令、路径、字段名。它应该一眼可辨，但不该抢走正文的注意力。

---

## 一份检查清单

- [ ] 标题是否说明了这一节要解决的问题
- [ ] 每段是否只做一件事
- [ ] 引用是否真的支撑了论点
- [ ] 结尾是否给出了下一步

写作的最后一步永远是删减。把不影响理解的句子拿掉，把重复的解释合并，把含糊的形容词换成一个具体的事实。
`;

const diagrams = `# 图表与结构

文字适合论证，图表适合呈现关系。两者混排时，图应该回答问题，而不是填满空白。

## 流程图

\`\`\`mermaid
flowchart TB
  I[输入 Markdown] --> P[解析 AST]
  P --> R[渲染 HTML]
  R --> V[预览]
  P --> O[提取大纲]
  O --> S[侧栏导航]
\`\`\`

## 时序图

\`\`\`mermaid
sequenceDiagram
  participant U as 作者
  participant E as 编辑器
  participant F as 文件系统
  U->>E: 输入
  E-->>U: 实时预览
  U->>E: ⌘S
  E->>F: 原子写入
  F-->>E: 完成
  E-->>U: 已保存
\`\`\`

## 状态图

\`\`\`mermaid
stateDiagram-v2
  [*] --> 草稿
  草稿 --> 修改中: 编辑
  修改中 --> 已保存: ⌘S
  已保存 --> 修改中: 继续编辑
  草稿 --> 已发布: 导出
  已保存 --> 已发布: 导出
\`\`\`

## 公式块

$$
\\begin{aligned}
P(A \\mid B) &= \\frac{P(B \\mid A)\\,P(A)}{P(B)} \\\\
\\text{其中}\\quad P(B) &> 0
\\end{aligned}
$$

## 表格里的结构

| 层 | 选型 | 理由 |
| --- | --- | --- |
| 桌面壳 | Wails | 复用 Go，窗口与文件能力直接可用 |
| 编辑器 | CodeMirror 6 | 输入性能稳定，扩展可控 |
| 渲染 | markdown-it | 插件生态成熟，输出可预测 |
| 数学 | KaTeX | 排版质量高，不依赖网络 |
| 图表 | Mermaid | 图表随文本一起版本管理 |
`;

export const demoDocs: Record<string, DocumentFile> = {
  "/mdreviewer-demo/欢迎.md": {
    path: "/mdreviewer-demo/欢迎.md",
    name: "欢迎.md",
    dir: "/mdreviewer-demo",
    content: welcome,
  },
  "/mdreviewer-demo/排版/长文的呼吸.md": {
    path: "/mdreviewer-demo/排版/长文的呼吸.md",
    name: "长文的呼吸.md",
    dir: "/mdreviewer-demo/排版",
    content: typography,
  },
  "/mdreviewer-demo/图表与公式.md": {
    path: "/mdreviewer-demo/图表与公式.md",
    name: "图表与公式.md",
    dir: "/mdreviewer-demo",
    content: diagrams,
  },
};

export const demoTree: TreeNode = {
  name: "mdreviewer-demo",
  path: "/mdreviewer-demo",
  isDir: true,
  children: [
    {
      name: "排版",
      path: "/mdreviewer-demo/排版",
      isDir: true,
      children: [
        {
          name: "长文的呼吸.md",
          path: "/mdreviewer-demo/排版/长文的呼吸.md",
          isDir: false,
        },
      ],
    },
    {
      name: "图表与公式.md",
      path: "/mdreviewer-demo/图表与公式.md",
      isDir: false,
    },
    {
      name: "欢迎.md",
      path: "/mdreviewer-demo/欢迎.md",
      isDir: false,
    },
  ],
};

export const sampleDoc: DocumentFile = demoDocs["/mdreviewer-demo/欢迎.md"];
