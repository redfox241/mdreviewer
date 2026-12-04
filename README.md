# mdreviewer

一个本地优先的 Markdown 编辑器与校样台：左边是原稿，右边是排好版的成稿。基于 **Go + Wails + React + CodeMirror**，一套代码构建 macOS 与 Windows 桌面应用。

![浅色主题](docs/screenshot-light.png)

![深色主题](docs/screenshot-dark.png)

## 它解决什么

大多数 Markdown 工具要么只负责预览，要么把编辑体验做成一个网页。mdreviewer 把「写」和「读」放在同一个窗口里：原文保持纯文本的确定性，右侧按长文阅读的尺度排版。没有账号，没有云端，不会把稿子传到任何地方。

## 功能

- **分栏编辑与实时预览**，可切换「分栏 / 原稿 / 成稿」，拖动中线调整比例
- **双向同步滚动**，左侧写到哪里，右侧读到哪里；可随时关闭
- **GFM**：表格、任务列表、删除线、脚注、自动链接
- **代码高亮**与一键复制，覆盖常见语言，代码块标注语言
- **KaTeX** 行内与块级公式，离线渲染
- **Mermaid** 流程图、时序图、状态图，编辑后即时重绘
- **文件树与多标签**：打开一个文件夹，按目录浏览 Markdown；多文档标签切换
- **大纲导航**：按标题层级跳转，跟随当前滚动位置高亮
- **导出**：独立 HTML（样式、公式、图表、图片一起打包）与系统打印 / 另存为 PDF
- **主题与排版**：明暗主题、跟随系统；衬线 / 无衬线 / 等宽正文，字号、行距、行宽、原稿字号都可调
- **本地优先**：原子写入、未保存提醒、最近文件、自动保存（可选）、拖入文件直接打开
- **窗口**：双击标题栏放大 / 还原，标题栏可拖动

## 技术栈

| 层 | 选型 |
| --- | --- |
| 桌面框架 | Wails v2（WKWebView / WebView2） |
| 后端 | Go，负责窗口、文件读写、目录树、最近文件、设置持久化 |
| 前端 | React 19 + TypeScript + Vite |
| 编辑 | CodeMirror 6（Markdown 语法、搜索、列表延续、格式化快捷键） |
| 渲染 | markdown-it + highlight.js + KaTeX + Mermaid + DOMPurify |
| 样式 | 原生 CSS 变量，无 UI 框架 |

## 目录结构

```
.
├── main.go                     # Wails 入口与窗口配置
├── app.go                      # 绑定给前端的文件 / 设置 / 窗口能力
├── internal/
│   ├── files/                  # 目录树、文本读写（原子写入）
│   └── store/                  # 设置与最近文件持久化
├── frontend/
│   ├── src/
│   │   ├── App.tsx             # 布局、快捷键、打印流程
│   │   ├── store.ts            # 文档标签、偏好、模态与提示
│   │   ├── components/         # 标题栏、侧栏、编辑器、预览、设置…
│   │   ├── lib/                # Markdown 渲染、Mermaid、导出、路径、滚动同步
│   │   └── styles/             # 设计令牌、应用样式、正文排版
│   ├── wailsjs/                # Go 绑定与 Wails 运行时
│   └── index.html
├── build/appicon.png           # 应用图标（1024×1024）
├── scripts/build-mac-app.sh    # 不依赖 Wails CLI 的 macOS 本地打包
└── docs/                       # 设计说明与截图
```

## 开发

前置：Go 1.26+、Node.js 20.19+ 或 22.12+、Wails CLI。

```bash
go install github.com/wailsapp/wails/v2/cmd/wails@v2.17.1
export PATH="$PATH:$(go env GOPATH)/bin"
wails doctor

make install      # 安装前端依赖
make dev          # Wails 开发模式
```

构建安装包：

```bash
make build        # 当前平台
```

如果本机没有 Wails CLI，或新版 macOS SDK 在直接链接时提示 `_OBJC_CLASS_$_UTType`，可以直接打包一个本地 `.app`：

```bash
./scripts/build-mac-app.sh
open build/bin/mdreviewer.app
```

脚本会带上 `desktop,production` 构建标签，并补上 `UniformTypeIdentifiers` 框架。

测试：

```bash
make test         # go test ./... + 前端 vitest
make typecheck
```

## 快捷键

| 操作 | macOS | Windows / Linux |
| --- | --- | --- |
| 打开文件 | `⌘O` | `Ctrl+O` |
| 打开文件夹 | `⌘⇧O` | `Ctrl+Shift+O` |
| 新建文档 | `⌘N` | `Ctrl+N` |
| 保存 | `⌘S` | `Ctrl+S` |
| 另存为 | `⌘⇧S` | `Ctrl+Shift+S` |
| 关闭标签 | `⌘W` | `Ctrl+W` |
| 打印 / 另存为 PDF | `⌘P` | `Ctrl+P` |
| 导出 HTML | `⌘⇧E` | `Ctrl+Shift+E` |
| 设置 | `⌘,` | `Ctrl+,` |
| 文档内搜索 | `⌘F` | `Ctrl+F` |
| 粗体 / 斜体 / 行内代码 / 链接 | `⌘B` / `⌘I` / `⌘E` / `⌘K` | 对应的 `Ctrl` 组合 |

编辑区内回车会延续列表与引用，退格会删掉 Markdown 标记。

## 数据放在哪里

只保存偏好与最近文件，不复制文档内容：

- macOS：`~/Library/Application Support/mdreviewer/settings.json`
- Windows：`%AppData%\mdreviewer\settings.json`

删除这个文件即可恢复首次启动状态。文档本身始终由你选择的路径直接读写，保存采用临时文件 + 重命名，避免写到一半损坏原文件。

## 已知边界

- 不监听外部程序对同一文件的修改；需要重新打开或切换标签来刷新。
- 导出的 HTML 不依赖外部脚本，但字体使用系统中可用的字体；应用内预览使用随包内置的 Literata、IBM Plex Sans 与 JetBrains Mono。
- PDF 走系统打印面板，由系统负责分页；复杂图表建议先在预览里确认。
- 文件夹扫描最多 10 层、4000 个节点，会跳过隐藏目录与 `node_modules`、`dist` 等构建目录。
- 没有云同步、账号、协作和遥测。

设计取舍与实现细节见 [docs/DESIGN.md](docs/DESIGN.md)。
