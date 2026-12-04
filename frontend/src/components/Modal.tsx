import { AlertTriangle, X } from "lucide-react";
import { useEffect } from "react";
import type { ModalState, Tab } from "../lib/types";

interface ModalProps {
  modal: ModalState | null;
  docs: Tab[];
  onCloseTab: (save: boolean) => void;
  onQuit: (save: boolean) => void;
  onCancel: () => void;
}

export function Modal({
  modal,
  docs,
  onCloseTab,
  onQuit,
  onCancel,
}: ModalProps) {
  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal, onCancel]);

  if (!modal) return null;

  if (modal.type === "error") {
    return (
      <div className="modal-layer" role="presentation" onClick={onCancel}>
        <div
          className="modal"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="modal-icon is-error">
            <AlertTriangle size={18} strokeWidth={1.8} />
          </div>
          <div className="modal-copy">
            <h2 id="modal-title">{modal.title}</h2>
            <p className="modal-message">{modal.message}</p>
          </div>
          <div className="modal-actions">
            <button type="button" className="button-primary" onClick={onCancel} autoFocus>
              知道了
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (modal.type === "quit") {
    const dirty = docs.filter((tab) => tab.content !== tab.savedContent);
    const untitled = dirty.some((tab) => !tab.path);
    return (
      <div className="modal-layer" role="presentation" onClick={onCancel}>
        <div
          className="modal"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="modal-icon">
            <AlertTriangle size={18} strokeWidth={1.8} />
          </div>
          <div className="modal-copy">
            <h2 id="modal-title">退出前保存？</h2>
            <p className="modal-message">
              {dirty.length
                ? `${dirty.length} 篇文档还有未保存的修改。`
                : "有修改还没有写入磁盘。"}
              {untitled ? " 其中未命名的文档会先询问保存位置。" : ""}
            </p>
          </div>
          <div className="modal-actions is-spread">
            <button type="button" className="button-quiet" onClick={onCancel}>
              取消
            </button>
            <div className="modal-actions-right">
              <button
                type="button"
                className="button-danger-quiet"
                onClick={() => onQuit(false)}
              >
                不保存，退出
              </button>
              <button
                type="button"
                className="button-primary"
                onClick={() => onQuit(true)}
                autoFocus
              >
                全部保存并退出
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const target = docs.find((tab) => tab.id === (modal as { tabId: string }).tabId);
  return (
    <div className="modal-layer" role="presentation" onClick={onCancel}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onCancel}
          aria-label="关闭"
        >
          <X size={14} strokeWidth={1.8} />
        </button>
        <div className="modal-icon">
          <AlertTriangle size={18} strokeWidth={1.8} />
        </div>
        <div className="modal-copy">
          <h2 id="modal-title">保存这篇修改？</h2>
          <p className="modal-message">
            「{target?.name ?? "未命名文档"}」还有未保存的内容，关闭标签会丢失这些修改。
          </p>
        </div>
        <div className="modal-actions is-spread">
          <button type="button" className="button-quiet" onClick={onCancel}>
            取消
          </button>
          <div className="modal-actions-right">
            <button
              type="button"
              className="button-danger-quiet"
              onClick={() => onCloseTab(false)}
            >
              不保存
            </button>
            <button
              type="button"
              className="button-primary"
              onClick={() => onCloseTab(true)}
              autoFocus
            >
              {target?.path ? "保存并关闭" : "保存…"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
