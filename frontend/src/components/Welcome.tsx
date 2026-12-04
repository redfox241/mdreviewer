import { useMemo } from "react";
import {
  ArrowRight,
  FileText,
  FolderOpen,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { renderMarkdown } from "../lib/markdown";
import type { RecentFile } from "../lib/types";

interface WelcomeProps {
  recent: RecentFile[];
  onOpenFile: () => void;
  onOpenFolder: () => void;
  onNew: () => void;
  onOpenSample: () => void;
  onOpenPath: (path: string) => void;
  onRemoveRecent: (path: string) => void;
  onClearRecent: () => void;
}

const specimen = `# 阅读的尺度

排版不是装饰。它决定一段文字是让人愿意读下去，还是读三行就想关掉。

> 好的版面不会让人注意到版面本身。它只是让阅读顺滑地发生。

正文的行宽停在 $72\\text{ch}$ 附近，行距留到 1.75，段落之间再松开一口气。

\`\`\`css
.prose {
  --measure: 72ch;
  line-height: 1.75;
}
\`\`\`

**粗体**用来标记结论，*斜体*只负责语气上的停顿。剩下的，交给留白。
`;

function relativeTime(timestamp: number): string {
  const delta = Date.now() - timestamp;
  if (!timestamp) return "";
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (delta < minute) return "刚刚";
  if (delta < hour) return `${Math.round(delta / minute)} 分钟前`;
  if (delta < day) return `${Math.round(delta / hour)} 小时前`;
  if (delta < 7 * day) return `${Math.round(delta / day)} 天前`;
  return new Date(timestamp).toLocaleDateString("zh-CN");
}

function parentPath(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/").filter(Boolean);
  if (parts.length <= 1) return path;
  return `…/${parts.slice(-2, -1).join("/")}`;
}

export function Welcome({
  recent,
  onOpenFile,
  onOpenFolder,
  onNew,
  onOpenSample,
  onOpenPath,
  onRemoveRecent,
  onClearRecent,
}: WelcomeProps) {
  const specimenHTML = useMemo(
    () => renderMarkdown(specimen, { docDir: "/" }).html,
    [],
  );

  return (
    <section className="welcome">
      <div className="welcome-copy">
        <div className="welcome-heading">
          <p className="welcome-kicker">本地 Markdown 校样台</p>
          <h1>
            Markdown 是原稿，
            <br />
            阅读才是成稿。
          </h1>
          <p className="welcome-lede">
            mdreviewer 把左边的纯文本，排成右边可以读很久的页面。
            不登录，不上传，所有文件都留在你自己的磁盘上。
          </p>
        </div>

        <div className="welcome-actions">
          <button type="button" className="button-primary" onClick={onOpenFile}>
            <FolderOpen size={15} strokeWidth={1.9} />
            打开 Markdown 文件
          </button>
          <button type="button" className="button-secondary" onClick={onOpenFolder}>
            打开文件夹
          </button>
          <button type="button" className="button-quiet" onClick={onNew}>
            <Plus size={14} strokeWidth={2} />
            新建
          </button>
        </div>

        <button type="button" className="sample-link" onClick={onOpenSample}>
          <Sparkles size={13} strokeWidth={1.8} />
          先看看它能做什么
          <ArrowRight size={13} strokeWidth={1.8} />
        </button>

        {recent.length ? (
          <div className="welcome-recent">
            <div className="welcome-recent-head">
              <span>最近打开</span>
              <button type="button" onClick={onClearRecent}>
                清空
              </button>
            </div>
            <div className="welcome-recent-list">
              {recent.slice(0, 5).map((item) => (
                <div className="welcome-recent-row" key={item.path}>
                  <button
                    type="button"
                    className="welcome-recent-main"
                    onClick={() => onOpenPath(item.path)}
                    title={item.path}
                  >
                    <FileText size={14} strokeWidth={1.7} />
                    <span className="welcome-recent-name">{item.name}</span>
                    <span className="welcome-recent-path">
                      {parentPath(item.path)}
                    </span>
                    <span className="welcome-recent-time">
                      {relativeTime(item.openedAt)}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="welcome-recent-remove"
                    onClick={() => onRemoveRecent(item.path)}
                    aria-label={`移除 ${item.name}`}
                  >
                    <X size={12} strokeWidth={2} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <p className="welcome-foot">
          Go + Wails 构建，支持 GFM、KaTeX、Mermaid，可导出 HTML 与 PDF
        </p>
      </div>

      <div className="welcome-specimen" aria-hidden="true">
        <div className="specimen-frame">
          <span className="crop crop-tl" />
          <span className="crop crop-tr" />
          <span className="crop crop-bl" />
          <span className="crop crop-br" />
          <div className="specimen-label">
            <span>样张</span>
            <span>实时排版</span>
          </div>
          <div
            className="prose specimen-prose"
            dangerouslySetInnerHTML={{ __html: specimenHTML }}
          />
        </div>
        <p className="specimen-caption">同一个文件，左边写给作者，右边写给读者。</p>
      </div>
    </section>
  );
}
