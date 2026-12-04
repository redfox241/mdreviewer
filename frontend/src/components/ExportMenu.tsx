import { FileCode2, FolderSearch, Printer, X } from "lucide-react";
import { shortcut } from "../lib/platform";

interface ExportMenuProps {
  canExport: boolean;
  canReveal: boolean;
  onExportHTML: () => void;
  onPrint: () => void;
  onReveal: () => void;
  onClose: () => void;
}

export function ExportMenu({
  canExport,
  canReveal,
  onExportHTML,
  onPrint,
  onReveal,
  onClose,
}: ExportMenuProps) {
  return (
    <div className="popover export-menu" role="dialog" aria-label="导出">
      <div className="popover-head">
        <h2>导出</h2>
        <button
          type="button"
          className="icon-button is-small"
          onClick={onClose}
          aria-label="关闭导出菜单"
        >
          <X size={14} strokeWidth={1.8} />
        </button>
      </div>

      <button
        type="button"
        className="export-option"
        onClick={onExportHTML}
        disabled={!canExport}
      >
        <FileCode2 size={17} strokeWidth={1.7} />
        <span>
          <strong>独立 HTML</strong>
          <small>连同样式、公式与图表一起打包</small>
        </span>
        <kbd>{shortcut("Mod+Shift+E")}</kbd>
      </button>

      <button
        type="button"
        className="export-option"
        onClick={onPrint}
        disabled={!canExport}
      >
        <Printer size={17} strokeWidth={1.7} />
        <span>
          <strong>打印 / 另存为 PDF</strong>
          <small>在系统打印面板里选择存储为 PDF</small>
        </span>
        <kbd>{shortcut("Mod+P")}</kbd>
      </button>

      <button
        type="button"
        className="export-option is-quiet"
        onClick={onReveal}
        disabled={!canReveal}
      >
        <FolderSearch size={16} strokeWidth={1.7} />
        <span>
          <strong>在 Finder 中显示</strong>
          <small>打开当前文件所在的文件夹</small>
        </span>
      </button>
    </div>
  );
}
