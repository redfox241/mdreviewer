import { Plus, X } from "lucide-react";
import type { Tab } from "../lib/types";
import { shortcut } from "../lib/platform";

interface TabStripProps {
  docs: Tab[];
  activeId: string | null;
  onActivate: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
}

export function TabStrip({
  docs,
  activeId,
  onActivate,
  onClose,
  onNew,
}: TabStripProps) {
  return (
    <nav className="tab-strip" aria-label="打开的文档">
      <div className="tab-scroll">
        {docs.map((tab) => {
          const dirty = tab.content !== tab.savedContent;
          const active = tab.id === activeId;
          return (
            <div
              key={tab.id}
              className={`doc-tab ${active ? "is-active" : ""}`}
              title={tab.path ?? tab.name}
            >
              <button
                type="button"
                className="doc-tab-main"
                onClick={() => onActivate(tab.id)}
                onAuxClick={(event) => {
                  if (event.button === 1) onClose(tab.id);
                }}
                role="tab"
                aria-selected={active}
              >
                <span
                  className={`tab-dot ${dirty ? "is-dirty" : ""}`}
                  aria-hidden="true"
                />
                <span className="tab-name">{tab.name}</span>
              </button>
              <button
                type="button"
                className="tab-close"
                onClick={() => onClose(tab.id)}
                aria-label={`关闭 ${tab.name}`}
              >
                <X size={12} strokeWidth={2} />
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="tab-new"
        onClick={onNew}
        title={`新建文档 (${shortcut("Mod+N")})`}
        aria-label="新建文档"
      >
        <Plus size={15} strokeWidth={1.8} />
      </button>
    </nav>
  );
}
