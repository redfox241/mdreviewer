export type ThemeMode = "light" | "dark" | "system";
export type PreviewFont = "serif" | "sans" | "mono";
export type ViewMode = "split" | "editor" | "preview";
export type SidebarTab = "files" | "outline";

export interface Preferences {
  theme: ThemeMode;
  previewFont: PreviewFont;
  fontSize: number;
  lineHeight: number;
  measure: number;
  editorFontSize: number;
  syncScroll: boolean;
  autoSave: boolean;
  showSidebar: boolean;
}

export interface RecentFile {
  path: string;
  name: string;
  openedAt: number;
}

export interface AppSettings extends Preferences {
  workspace: string;
  lastFile: string;
  recent: RecentFile[];
}

export interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children?: TreeNode[];
}

export interface Workspace {
  root: string;
  name: string;
  tree: TreeNode;
}

export interface DocumentFile {
  path: string | null;
  name: string;
  dir: string;
  content: string;
}

export interface Tab {
  id: string;
  path: string | null;
  name: string;
  dir: string;
  content: string;
  savedContent: string;
  scrollTop: number;
  savedAt: number | null;
}

export interface OutlineItem {
  level: number;
  text: string;
  line: number;
  id: string;
}

export interface Toast {
  id: number;
  message: string;
  kind: "info" | "error" | "success";
}

export type ModalState =
  | { type: "close-tab"; tabId: string }
  | { type: "quit" }
  | { type: "error"; title: string; message: string }
  | { type: "about" };

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  previewFont: "serif",
  fontSize: 17,
  lineHeight: 1.75,
  measure: 72,
  editorFontSize: 14,
  syncScroll: true,
  autoSave: false,
  showSidebar: true,
};

export function isDirty(tab: Tab): boolean {
  return tab.content !== tab.savedContent;
}

export function tabTitle(tab: Tab): string {
  return tab.path ? tab.name : `${tab.name}`;
}
