import { useEffect, useState } from "react";
import { cursorChannel, type CursorPosition } from "../lib/bus";
import {
  countCharacters,
  countWords,
  formatCount,
  readingMinutes,
} from "../lib/words";
import type { Tab } from "../lib/types";

interface StatusBarProps {
  tab: Tab;
}

function clock(timestamp: number | null): string {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function StatusBar({ tab }: StatusBarProps) {
  const [cursor, setCursor] = useState<CursorPosition>({ line: 1, column: 1 });

  useEffect(() => cursorChannel.subscribe(setCursor), []);

  const dirty = tab.content !== tab.savedContent;
  const words = countWords(tab.content);
  const chars = countCharacters(tab.content);
  const minutes = readingMinutes(words);

  return (
    <footer className="statusbar">
      <div className="status-left">
        <span>
          第 {cursor.line} 行<span className="status-gap" />第 {cursor.column} 列
        </span>
        <span className="status-divider" aria-hidden="true" />
        <span className="status-editor">Markdown</span>
      </div>

      <div className="status-path" title={tab.path ?? undefined}>
        {tab.path ?? "尚未保存到磁盘"}
      </div>

      <div className="status-right">
        <span>{formatCount(words)} 字</span>
        <span className="status-divider" aria-hidden="true" />
        <span>{formatCount(chars)} 字符</span>
        <span className="status-divider" aria-hidden="true" />
        <span>约 {minutes} 分钟</span>
        <span className="status-divider" aria-hidden="true" />
        <span className={dirty ? "status-dirty" : "status-saved"}>
          {dirty ? "未保存" : tab.savedAt ? `已保存 ${clock(tab.savedAt)}` : "新文档"}
        </span>
      </div>
    </footer>
  );
}
