import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  RefreshCw,
  X,
} from "lucide-react";
import {
  cursorChannel,
  editorScrollChannel,
  jumpChannel,
} from "../lib/bus";
import { activeOutlineIndex, extractOutline } from "../lib/outline";
import type {
  RecentFile,
  SidebarTab,
  Tab,
  TreeNode,
  Workspace,
} from "../lib/types";

interface SidebarProps {
  tab: Tab | undefined;
  workspace: Workspace | null;
  tabId: SidebarTab;
  recent: RecentFile[];
  onTab: (tab: SidebarTab) => void;
  onOpenPath: (path: string) => void;
  onOpenDialog: () => void;
  onOpenFolder: () => void;
  onRefresh: () => void;
  onRemoveRecent: (path: string) => void;
  onClose: () => void;
}

function FileRow({
  node,
  depth,
  activePath,
  onOpenPath,
}: {
  node: TreeNode;
  depth: number;
  activePath: string | undefined;
  onOpenPath: (path: string) => void;
}) {
  const [open, setOpen] = useState(depth === 0);
  const indent = 10 + depth * 13;

  if (node.isDir) {
    return (
      <div className="tree-branch">
        <button
          type="button"
          className="tree-row is-dir"
          style={{ paddingLeft: indent }}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          <span className="tree-caret">
            {open ? (
              <ChevronDown size={12} strokeWidth={2} />
            ) : (
              <ChevronRight size={12} strokeWidth={2} />
            )}
          </span>
          {open ? (
            <FolderOpen size={13} strokeWidth={1.7} className="tree-icon" />
          ) : (
            <Folder size={13} strokeWidth={1.7} className="tree-icon" />
          )}
          <span className="tree-label">{node.name}</span>
        </button>
        {open && node.children?.length ? (
          <div className="tree-children">
            {node.children.map((child) => (
              <FileRow
                key={child.path}
                node={child}
                depth={depth + 1}
                activePath={activePath}
                onOpenPath={onOpenPath}
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`tree-row is-file ${activePath === node.path ? "is-active" : ""}`}
      style={{ paddingLeft: indent + 17 }}
      onClick={() => onOpenPath(node.path)}
      title={node.path}
    >
      <FileText size={13} strokeWidth={1.7} className="tree-icon" />
      <span className="tree-label">{node.name.replace(/\.(md|markdown|mdx|txt)$/i, "")}</span>
      <span className="tree-ext">
        {node.name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()}
      </span>
    </button>
  );
}

export function Sidebar({
  tab,
  workspace,
  tabId,
  recent,
  onTab,
  onOpenPath,
  onOpenDialog,
  onOpenFolder,
  onRefresh,
  onRemoveRecent,
  onClose,
}: SidebarProps) {
  const [line, setLine] = useState(1);

  useEffect(() => {
    const offCursor = cursorChannel.subscribe((cursor) => setLine(cursor.line));
    const offScroll = editorScrollChannel.subscribe((value) => setLine(value));
    return () => {
      offCursor();
      offScroll();
    };
  }, []);

  const outline = useMemo(
    () => (tab ? extractOutline(tab.content) : []),
    [tab?.content],
  );
  const activeIndex = activeOutlineIndex(outline, line);

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <div className="sidebar-tabs" role="tablist">
          <button
            type="button"
            className={`sidebar-tab ${tabId === "files" ? "is-active" : ""}`}
            onClick={() => onTab("files")}
            role="tab"
            aria-selected={tabId === "files"}
          >
            文件
          </button>
          <button
            type="button"
            className={`sidebar-tab ${tabId === "outline" ? "is-active" : ""}`}
            onClick={() => onTab("outline")}
            role="tab"
            aria-selected={tabId === "outline"}
          >
            大纲
          </button>
        </div>
        <button
          type="button"
          className="icon-button is-small"
          onClick={onClose}
          title="收起侧栏"
          aria-label="收起侧栏"
        >
          <X size={14} strokeWidth={1.8} />
        </button>
      </div>

      {tabId === "files" ? (
        <div className="sidebar-body">
          {workspace ? (
            <>
              <div className="sidebar-section-head">
                <div className="workspace-name" title={workspace.root}>
                  <FolderOpen size={13} strokeWidth={1.8} />
                  <span>{workspace.name}</span>
                </div>
                <div className="section-actions">
                  <button
                    type="button"
                    className="icon-button is-small"
                    onClick={onRefresh}
                    title="刷新文件列表"
                    aria-label="刷新文件列表"
                  >
                    <RefreshCw size={13} strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    className="icon-button is-small"
                    onClick={onOpenFolder}
                    title="打开其他文件夹"
                    aria-label="打开其他文件夹"
                  >
                    <FolderPlus size={13} strokeWidth={1.8} />
                  </button>
                </div>
              </div>
              <div className="file-tree">
                {workspace.tree.children?.length ? (
                  workspace.tree.children.map((node) => (
                    <FileRow
                      key={node.path}
                      node={node}
                      depth={0}
                      activePath={tab?.path ?? undefined}
                      onOpenPath={onOpenPath}
                    />
                  ))
                ) : (
                  <p className="sidebar-empty">
                    这个文件夹里还没有 Markdown 文件。
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="sidebar-section-head">
              <div className="workspace-name">
                <Folder size={13} strokeWidth={1.8} />
                <span>尚未打开文件夹</span>
              </div>
            </div>
          )}

          {recent.length ? (
            <div className="recent-section">
              <div className="sidebar-section-head is-quiet">
                <span className="section-label">最近打开</span>
              </div>
              {recent.slice(0, 6).map((item) => (
                <div className="recent-row" key={item.path}>
                  <button
                    type="button"
                    className="recent-main"
                    onClick={() => onOpenPath(item.path)}
                    title={item.path}
                  >
                    <FileText size={12} strokeWidth={1.7} />
                    <span>{item.name}</span>
                  </button>
                  <button
                    type="button"
                    className="recent-remove"
                    onClick={() => onRemoveRecent(item.path)}
                    aria-label={`从最近列表移除 ${item.name}`}
                  >
                    <X size={11} strokeWidth={2} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="sidebar-body">
          {tab ? (
            outline.length ? (
              <div className="outline-list">
                {outline.map((item, index) => (
                  <button
                    type="button"
                    key={`${item.id}-${item.line}`}
                    className={`outline-item level-${item.level} ${
                      index === activeIndex ? "is-active" : ""
                    }`}
                    style={{ paddingLeft: 14 + (item.level - 1) * 13 }}
                    onClick={() => jumpChannel.emit(item.line)}
                    title={item.text}
                  >
                    <span className="outline-text">{item.text}</span>
                    <span className="outline-line">{item.line}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="sidebar-empty">
                这篇文档还没有标题。用 <code>## 标题</code> 开始分层。
              </p>
            )
          ) : (
            <p className="sidebar-empty">打开一篇文档后，这里会出现它的结构。</p>
          )}
        </div>
      )}

      <div className="sidebar-foot">
        <button type="button" className="foot-action" onClick={onOpenDialog}>
          <FilePlus2 size={13} strokeWidth={1.8} />
          打开文件
        </button>
        <button type="button" className="foot-action" onClick={onOpenFolder}>
          <FolderPlus size={13} strokeWidth={1.8} />
          打开文件夹
        </button>
      </div>
    </aside>
  );
}
