import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { Toast } from "../lib/types";

interface ToastsProps {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <button
          type="button"
          key={toast.id}
          className={`toast toast-${toast.kind}`}
          onClick={() => onDismiss(toast.id)}
        >
          {toast.kind === "success" ? (
            <CheckCircle2 size={14} strokeWidth={1.9} />
          ) : toast.kind === "error" ? (
            <AlertCircle size={14} strokeWidth={1.9} />
          ) : (
            <Info size={14} strokeWidth={1.9} />
          )}
          <span>{toast.message}</span>
        </button>
      ))}
    </div>
  );
}
