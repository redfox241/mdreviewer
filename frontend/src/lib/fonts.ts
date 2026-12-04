import type { PreviewFont } from "./types";

export const fontStacks: Record<PreviewFont, string> = {
  serif:
    '"Literata Variable", "Literata", "Songti SC", "Noto Serif SC", Georgia, "Times New Roman", serif',
  sans: '"IBM Plex Sans Variable", "IBM Plex Sans", "PingFang SC", "Noto Sans SC", "Helvetica Neue", sans-serif',
  mono: '"JetBrains Mono Variable", "JetBrains Mono", "SFMono-Regular", Menlo, "Courier New", monospace',
};
