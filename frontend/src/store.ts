import { create } from "zustand";
import * as bridge from "./lib/bridge";
import { exportStandaloneHTML } from "./lib/export";
import { isMarkdownPath } from "./lib/paths";
import {
  DEFAULT_PREFERENCES,
  isDirty,
  type AppSettings,
  type DocumentFile,
  type ModalState,
  type Preferences,
  type SidebarTab,
  type Tab,
  type Toast,
  type TreeNode,
  type ViewMode,
  type Workspace,
} from "./lib/types";

interface StoreState {
  booted: boolean;
  version: string;
  configDir: string;
  settings: AppSettings;
  docs: Tab[];
  activeId: string | null;
  workspace: Workspace | null;
  viewMode: ViewMode;
  sidebarTab: SidebarTab;
  splitRatio: number;
  settingsOpen: boolean;
  exportOpen: boolean;
  modal: ModalState | null;
  toasts: Toast[];
  printing: boolean;

  boot: () => Promise<void>;
  openDocument: (doc: DocumentFile) => void;
  openDocByPath: (path: string) => Promise<void>;
  openDialog: () => Promise<void>;
  openFolderDialog: () => Promise<void>;
  loadWorkspace: (root: string) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  openDropped: (paths: string[]) => Promise<void>;
  newDoc: () => void;
  openSample: () => void;
  setActive: (id: string) => void;
  closeTab: (id: string) => void;
  confirmCloseTab: (save: boolean) => Promise<void>;
  setContent: (id: string, content: string) => void;
  setTabScroll: (id: string, scrollTop: number) => void;
  save: (id?: string) => Promise<boolean>;
  saveAs: (id?: string) => Promise<boolean>;
  closeRequested: () => void;
  confirmQuit: (save: boolean) => Promise<void>;
  cancelModal: () => void;
  setViewMode: (mode: ViewMode) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  toggleSidebar: () => void;
  setSplitRatio: (ratio: number) => void;
  updatePreferences: (partial: Partial<Preferences>) => void;
  toggleTheme: () => void;
  setSettingsOpen: (open: boolean) => void;
  setExportOpen: (open: boolean) => void;
  showToast: (message: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: number) => void;
  setModal: (modal: ModalState | null) => void;
  exportHTML: () => Promise<void>;
  print: () => void;
  setPrinting: (printing: boolean) => void;
  openLink: (href: string) => void;
  removeRecent: (path: string) => Promise<void>;
  clearRecent: () => Promise<void>;
  revealPath: (path: string) => void;
}

const SPLIT_KEY = "mdreviewer.splitRatio";

function initialSettings(): AppSettings {
  return {
    ...DEFAULT_PREFERENCES,
    workspace: "",
    lastFile: "",
    recent: [],
  };
}

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `doc-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "发生了未知错误。";
}

function suggestName(name: string): string {
  if (/\.[a-z0-9]{1,5}$/i.test(name)) return name;
  return `${name}.md`;
}

function splitRatioFromStorage(): number {
  const raw = Number(localStorage.getItem(SPLIT_KEY));
  if (Number.isFinite(raw) && raw >= 0.2 && raw <= 0.8) return raw;
  return 0.46;
}

function withRecent(
  settings: AppSettings,
  path: string,
  name: string,
): AppSettings {
  return {
    ...settings,
    lastFile: path,
    recent: [
      { path, name, openedAt: Date.now() },
      ...settings.recent.filter((item) => item.path !== path),
    ].slice(0, 20),
  };
}

function firstMarkdownFile(node: TreeNode | undefined): string | null {
  if (!node) return null;
  if (!node.isDir) return isMarkdownPath(node.path) ? node.path : null;
  for (const child of node.children ?? []) {
    const found = firstMarkdownFile(child);
    if (found) return found;
  }
  return null;
}

const autoSaveTimers = new Map<string, ReturnType<typeof setTimeout>>();
let prefsTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<StoreState>((set, get) => ({
  booted: false,
  version: "",
  configDir: "",
  settings: initialSettings(),
  docs: [],
  activeId: null,
  workspace: null,
  viewMode: "split",
  sidebarTab: "files",
  splitRatio: splitRatioFromStorage(),
  settingsOpen: false,
  exportOpen: false,
  modal: null,
  toasts: [],
  printing: false,

  boot: async () => {
    try {
      const data = await bridge.bootstrap();
      set({
        booted: true,
        version: data.version,
        configDir: data.configDir,
        settings: data.settings,
        sidebarTab: "files",
      });
      if (data.settings.workspace) {
        try {
          const workspace = await bridge.loadWorkspace(data.settings.workspace);
          set({ workspace });
        } catch {
          /* the folder may have moved; keep the recent list instead */
        }
      }
      if (data.settings.lastFile) {
        try {
          const doc = await bridge.readDocument(data.settings.lastFile);
          get().openDocument(doc);
        } catch {
          /* missing recent file: fall through to the workspace */
        }
      }
      if (!get().docs.length && data.settings.workspace) {
        const first = firstMarkdownFile(get().workspace?.tree);
        if (first) await get().openDocByPath(first);
      }
    } catch (error) {
      set({
        booted: true,
        modal: {
          type: "error",
          title: "无法读取设置",
          message: errorText(error),
        },
      });
    }
  },

  openDocument: (doc) => {
    const state = get();
    const existing = doc.path
      ? state.docs.find((tab) => tab.path === doc.path)
      : undefined;
    if (existing) {
      set({ activeId: existing.id });
      return;
    }
    const tab = makeTab(doc.content, doc.name, doc.dir, doc.path);
    set({
      docs: [...state.docs, tab],
      activeId: tab.id,
      settings: doc.path
        ? withRecent(state.settings, doc.path, doc.name)
        : state.settings,
    });
  },

  openDocByPath: async (path) => {
    const existing = get().docs.find((tab) => tab.path === path);
    if (existing) {
      set({ activeId: existing.id });
      return;
    }
    try {
      const doc = await bridge.readDocument(path);
      get().openDocument(doc);
    } catch (error) {
      set({
        modal: {
          type: "error",
          title: "打不开这个文件",
          message: errorText(error),
        },
      });
    }
  },

  openDialog: async () => {
    get().setExportOpen(false);
    try {
      const doc = await bridge.openFileDialog();
      if (doc) get().openDocument(doc);
    } catch (error) {
      set({
        modal: {
          type: "error",
          title: "打不开这个文件",
          message: errorText(error),
        },
      });
    }
  },

  openFolderDialog: async () => {
    try {
      const workspace = await bridge.openFolderDialog();
      if (!workspace) return;
      set((state) => ({
        workspace,
        settings: { ...state.settings, workspace: workspace.root },
      }));
      if (!get().docs.length) {
        const first = firstMarkdownFile(workspace.tree);
        if (first) await get().openDocByPath(first);
        else get().showToast("这个文件夹里还没有 Markdown 文件。", "info");
      }
    } catch (error) {
      set({
        modal: {
          type: "error",
          title: "打不开这个文件夹",
          message: errorText(error),
        },
      });
    }
  },

  loadWorkspace: async (root) => {
    try {
      const workspace = await bridge.loadWorkspace(root);
      set((state) => ({
        workspace,
        settings: { ...state.settings, workspace: workspace.root },
      }));
    } catch (error) {
      get().showToast(errorText(error), "error");
      throw error;
    }
  },

  refreshWorkspace: async () => {
    const root = get().workspace?.root;
    if (!root) return;
    try {
      const workspace = await bridge.refreshWorkspace(root);
      set({ workspace });
      get().showToast("文件列表已刷新", "info");
    } catch (error) {
      get().showToast(errorText(error), "error");
    }
  },

  openDropped: async (paths) => {
    if (!paths.length) return;
    for (const path of paths.slice(0, 8)) {
      if (isMarkdownPath(path)) {
        await get().openDocByPath(path);
        continue;
      }
      try {
        await get().loadWorkspace(path);
        if (!get().docs.length) {
          const first = firstMarkdownFile(get().workspace?.tree);
          if (first) await get().openDocByPath(first);
        }
      } catch {
        get().showToast("只支持 Markdown 文件或文件夹。", "error");
      }
    }
  },

  newDoc: () => {
    const workspaceDir = get().workspace?.root ?? "";
    const tab = makeTab("", "未命名", workspaceDir);
    set((state) => ({ docs: [...state.docs, tab], activeId: tab.id }));
  },

  openSample: () => {
    const sample = bridge.sampleDocument();
    const tab = makeTab(sample.content, sample.name, "");
    set((state) => ({ docs: [...state.docs, tab], activeId: tab.id }));
  },

  setActive: (id) => set({ activeId: id }),

  closeTab: (id) => {
    const tab = get().docs.find((item) => item.id === id);
    if (!tab) return;
    if (isDirty(tab)) {
      set({ modal: { type: "close-tab", tabId: id } });
      return;
    }
    removeTab(get, id);
  },

  confirmCloseTab: async (save) => {
    const modal = get().modal;
    if (!modal || modal.type !== "close-tab") return;
    const target = get().docs.find((item) => item.id === modal.tabId);
    set({ modal: null });
    if (!target) return;
    if (save) {
      const ok = await get().save(target.id);
      if (!ok) return;
    }
    removeTab(get, target.id);
  },

  setContent: (id, content) => {
    set((state) => ({
      docs: state.docs.map((tab) =>
        tab.id === id ? { ...tab, content } : tab,
      ),
    }));
    const tab = get().docs.find((item) => item.id === id);
    if (!tab || !get().settings.autoSave || !tab.path) return;
    const previous = autoSaveTimers.get(id);
    if (previous) clearTimeout(previous);
    const path = tab.path;
    const timer = setTimeout(() => {
      const current = get().docs.find((item) => item.id === id);
      if (!current || !current.path || current.content === current.savedContent) {
        return;
      }
      bridge
        .saveDocument(path, current.content)
        .then((settings) => {
          set((state) => ({
            settings,
            docs: state.docs.map((doc) =>
              doc.id === id && doc.content === current.content
                ? {
                    ...doc,
                    savedContent: current.content,
                    savedAt: Date.now(),
                  }
                : doc,
            ),
          }));
        })
        .catch(() => {
          /* a manual save will surface the error message */
        });
    }, 900);
    autoSaveTimers.set(id, timer);
  },

  setTabScroll: (id, scrollTop) => {
    set((state) => ({
      docs: state.docs.map((tab) =>
        tab.id === id ? { ...tab, scrollTop } : tab,
      ),
    }));
  },

  save: async (id) => {
    const targetId = id ?? get().activeId;
    const tab = get().docs.find((item) => item.id === targetId);
    if (!tab) return false;
    if (!tab.path) return get().saveAs(tab.id);
    try {
      const settings = await bridge.saveDocument(tab.path, tab.content);
      set((state) => ({
        settings,
        docs: state.docs.map((doc) =>
          doc.id === tab.id
            ? {
                ...doc,
                savedContent: tab.content,
                savedAt: Date.now(),
              }
            : doc,
        ),
      }));
      get().showToast("已保存", "success");
      return true;
    } catch (error) {
      set({
        modal: {
          type: "error",
          title: "保存失败",
          message: errorText(error),
        },
      });
      return false;
    }
  },

  saveAs: async (id) => {
    const targetId = id ?? get().activeId;
    const tab = get().docs.find((item) => item.id === targetId);
    if (!tab) return false;
    try {
      const doc = await bridge.saveDocumentAs(
        tab.content,
        suggestName(tab.name),
      );
      if (!doc) return false;
      const savedPath = doc.path ?? tab.path;
      set((state) => ({
        settings: savedPath
          ? withRecent(state.settings, savedPath, doc.name)
          : state.settings,
        docs: state.docs.map((item) =>
          item.id === tab.id
            ? {
                ...item,
                path: doc.path,
                name: doc.name,
                dir: doc.dir,
                savedContent: tab.content,
                savedAt: Date.now(),
              }
            : item,
        ),
      }));
      get().showToast("已另存为 " + doc.name, "success");
      return true;
    } catch (error) {
      set({
        modal: {
          type: "error",
          title: "另存为失败",
          message: errorText(error),
        },
      });
      return false;
    }
  },

  closeRequested: () => set({ modal: { type: "quit" } }),

  confirmQuit: async (saveFirst) => {
    set({ modal: null });
    if (saveFirst) {
      const dirty = get().docs.filter(isDirty);
      for (const tab of dirty) {
        const ok = await get().save(tab.id);
        if (!ok) return;
      }
    }
    bridge.quit();
  },

  cancelModal: () => set({ modal: null }),

  setViewMode: (mode) => set({ viewMode: mode }),

  setSidebarTab: (tab) => set({ sidebarTab: tab, settingsOpen: false }),

  toggleSidebar: () => {
    const next = !get().settings.showSidebar;
    get().updatePreferences({ showSidebar: next });
  },

  setSplitRatio: (ratio) => {
    const clamped = Math.min(0.78, Math.max(0.22, ratio));
    set({ splitRatio: clamped });
    try {
      localStorage.setItem(SPLIT_KEY, String(clamped));
    } catch {
      /* ignore quota errors */
    }
  },

  updatePreferences: (partial) => {
    const settings = { ...get().settings, ...partial };
    set({ settings });
    if (prefsTimer) clearTimeout(prefsTimer);
    prefsTimer = setTimeout(() => {
      bridge
        .savePreferences(settings)
        .then((saved) => set({ settings: saved }))
        .catch(() => {
          /* preferences are not worth interrupting the writing flow */
        });
    }, 250);
  },

  toggleTheme: () => {
    const current = get().settings.theme;
    const next = current === "dark" ? "light" : "dark";
    get().updatePreferences({ theme: next });
  },

  setSettingsOpen: (open) => set({ settingsOpen: open, exportOpen: false }),

  setExportOpen: (open) => set({ exportOpen: open, settingsOpen: false }),

  showToast: (message, kind = "info") => {
    const id = Date.now() + Math.random();
    set((state) => ({
      toasts: [...state.toasts, { id, message, kind }].slice(-4),
    }));
    setTimeout(() => get().dismissToast(id), 2800);
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  setModal: (modal) => set({ modal }),

  exportHTML: async () => {
    const tab = activeTab(get());
    if (!tab) return;
    set({ exportOpen: false });
    try {
      get().showToast("正在打包 HTML…", "info");
      const html = await exportStandaloneHTML(tab.content, {
        title: tab.name.replace(/\.[^.]+$/, ""),
        docDir: tab.dir,
        dark: resolvedDark(get().settings.theme),
        prefs: get().settings,
      });
      const path = await bridge.exportHTML(html, suggestName(tab.name));
      if (path) get().showToast("HTML 已导出", "success");
    } catch (error) {
      set({
        modal: {
          type: "error",
          title: "导出失败",
          message: errorText(error),
        },
      });
    }
  },

  print: () => set({ printing: true, exportOpen: false }),

  setPrinting: (printing) => set({ printing }),

  openLink: (href) => {
    if (!href) return;
    if (href.startsWith("#")) {
      const target = document.getElementById(decodeURIComponent(href.slice(1)));
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (/^(https?:|mailto:)/i.test(href)) {
      bridge.openExternal(href);
      return;
    }
    if (isMarkdownPath(href)) {
      const tab = activeTab(get());
      const dir = tab?.dir || get().workspace?.root || "/";
      void get().openDocByPath(resolveLink(dir, href));
    }
  },

  removeRecent: async (path) => {
    try {
      const settings = await bridge.removeRecent(path);
      set({ settings });
    } catch {
      /* no-op */
    }
  },

  clearRecent: async () => {
    try {
      const settings = await bridge.clearRecent();
      set({ settings });
    } catch {
      /* no-op */
    }
  },

  revealPath: (path) => bridge.revealInFinder(path),
}));

// These helpers are attached below the store to keep the action list readable.
function makeTab(
  content: string,
  name: string,
  dir: string,
  path: string | null = null,
): Tab {
  return {
    id: makeId(),
    path,
    name,
    dir,
    content,
    savedContent: content,
    scrollTop: 0,
    savedAt: path ? Date.now() : null,
  };
}

function removeTab(get: () => StoreState, id: string) {
  const state = get();
  const index = state.docs.findIndex((tab) => tab.id === id);
  if (index < 0) return;
  const docs = state.docs.filter((tab) => tab.id !== id);
  let activeId = state.activeId;
  if (state.activeId === id) {
    const next = docs[index] ?? docs[index - 1] ?? null;
    activeId = next?.id ?? null;
  }
  const timer = autoSaveTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    autoSaveTimers.delete(id);
  }
  useStore.setState({ docs, activeId });
}

function activeTab(state: StoreState): Tab | undefined {
  return state.docs.find((tab) => tab.id === state.activeId);
}

function resolvedDark(theme: AppSettings["theme"]): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

function resolveLink(dir: string, href: string): string {
  const clean = href.split("#")[0] ?? href;
  const decoded = decodeURIComponent(clean);
  const parts = dir.replace(/\\/g, "/").split("/").filter(Boolean);
  for (const part of decoded.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  const prefix = dir.startsWith("/") ? "/" : "";
  return prefix + parts.join("/");
}

