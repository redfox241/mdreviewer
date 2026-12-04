import {
  Columns2,
  Eye,
  FileDown,
  Moon,
  PanelLeft,
  PencilLine,
  Settings2,
  Sun,
} from "lucide-react";
import type { Tab, ViewMode } from "../lib/types";
import { shortcut } from "../lib/platform";

interface TitleBarProps {
  tab: Tab | undefined;
  viewMode: ViewMode;
  sidebarOpen: boolean;
  dark: boolean;
  onViewMode: (mode: ViewMode) => void;
  onToggleSidebar: () => void;
  onToggleTheme: () => void;
  onExport: () => void;
  onSettings: () => void;
  onToggleMaximise: () => void;
}

function BrandMark() {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.2 3.4h7.3l4.3 4.3v12.1a.8.8 0 0 1-.8.8H6.2a.8.8 0 0 1-.8-.8V4.2a.8.8 0 0 1 .8-.8Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M13.4 3.6v4.2h4.2" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8.6 12.2h6.6M8.6 15.6h4.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

const views: { mode: ViewMode; label: string; icon: typeof Eye }[] = [
  { mode: "split", label: "分栏", icon: Columns2 },
  { mode: "editor", label: "原稿", icon: PencilLine },
  { mode: "preview", label: "成稿", icon: Eye },
];

export function TitleBar({
  tab,
  viewMode,
  sidebarOpen,
  dark,
  onViewMode,
  onToggleSidebar,
  onToggleTheme,
  onExport,
  onSettings,
  onToggleMaximise,
}: TitleBarProps) {
  return (
    <header
      className="titlebar"
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).closest("button")) return;
        onToggleMaximise();
      }}
    >
      <div className="brand">
        <BrandMark />
        <span className="brand-name">mdreviewer</span>
      </div>

      <div className="titlebar-doc" title={tab?.path ?? undefined}>
        {tab ? (
          <>
            <span className={`doc-state ${tab.content !== tab.savedContent ? "is-dirty" : ""}`} />
            <span className="doc-path">{tab.path ?? tab.name}</span>
          </>
        ) : (
          <span className="doc-path is-muted">Markdown 校样台</span>
        )}
      </div>

      <div className="titlebar-actions">
        {tab ? (
          <>
            <div className="view-switch" role="group" aria-label="视图">
              {views.map(({ mode, label, icon: Icon }) => (
                <button
                  key={mode}
                  type="button"
                  className={`view-button ${viewMode === mode ? "is-active" : ""}`}
                  onClick={() => onViewMode(mode)}
                  title={`${label}视图`}
                  aria-pressed={viewMode === mode}
                >
                  <Icon size={14} strokeWidth={1.8} />
                  <span className="view-label">{label}</span>
                </button>
              ))}
            </div>
            <span className="toolbar-divider" aria-hidden="true" />
          </>
        ) : null}

        <button
          type="button"
          className="icon-button"
          onClick={onToggleTheme}
          title={dark ? "切换到浅色" : "切换到深色"}
          aria-label={dark ? "切换到浅色" : "切换到深色"}
        >
          {dark ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />}
        </button>

        {tab ? (
          <button
            type="button"
            className="icon-button"
            onClick={onExport}
            title={`导出 (${shortcut("Mod+Shift+E")})`}
            aria-label="导出"
            data-popover-trigger="export"
          >
            <FileDown size={16} strokeWidth={1.8} />
          </button>
        ) : null}

        <button
          type="button"
          className="icon-button"
          onClick={onSettings}
          title="设置"
          aria-label="设置"
          data-popover-trigger="settings"
        >
          <Settings2 size={16} strokeWidth={1.8} />
        </button>

        {tab ? (
          <button
            type="button"
            className={`icon-button ${sidebarOpen ? "is-active" : ""}`}
            onClick={onToggleSidebar}
            title={sidebarOpen ? "收起侧栏" : "展开侧栏"}
            aria-label={sidebarOpen ? "收起侧栏" : "展开侧栏"}
            aria-pressed={sidebarOpen}
          >
            <PanelLeft size={16} strokeWidth={1.8} />
          </button>
        ) : null}
      </div>
    </header>
  );
}
