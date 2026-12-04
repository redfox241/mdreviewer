import * as GoApp from "../../wailsjs/go/main/App";
import {
  EventsOn,
  OnFileDrop,
  OnFileDropOff,
  WindowToggleMaximise,
} from "../../wailsjs/runtime/runtime";
import { demoDocs, demoTree, sampleDoc } from "./demo";
import {
  DEFAULT_PREFERENCES,
  type AppSettings,
  type DocumentFile,
  type Preferences,
  type RecentFile,
  type TreeNode,
  type Workspace,
} from "./types";

const hasWails =
  typeof window !== "undefined" &&
  Boolean((window as unknown as { go?: unknown }).go);

export const isDesktop = hasWails;

const SETTINGS_KEY = "mdreviewer.browser.settings";
const DOCS_KEY = "mdreviewer.browser.docs";
const DEMO_ROOT = "/mdreviewer-demo";

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage is best-effort in browser preview mode */
  }
}

function browserSettings(): AppSettings {
  const stored = readJSON<Partial<AppSettings>>(SETTINGS_KEY, {});
  const recent = Array.isArray(stored.recent) ? stored.recent : [];
  return {
    ...DEFAULT_PREFERENCES,
    ...stored,
    recent: recent.filter((item): item is RecentFile =>
      Boolean(item && typeof item.path === "string"),
    ),
    workspace: stored.workspace ?? "",
    lastFile: stored.lastFile ?? "",
  };
}

function saveBrowserSettings(settings: AppSettings) {
  writeJSON(SETTINGS_KEY, settings);
}

function storedDocs(): Record<string, string> {
  return readJSON<Record<string, string>>(DOCS_KEY, {});
}

function browserDocument(path: string): DocumentFile {
  const saved = storedDocs()[path];
  if (saved !== undefined) {
    const demo = demoDocs[path];
    const name = demo?.name ?? path.split("/").filter(Boolean).pop() ?? path;
    const dir = demo?.dir ?? path.replace(/\/[^/]*$/, "") ?? "browser://";
    return { path, name, dir, content: saved };
  }
  if (demoDocs[path]) {
    return demoDocs[path];
  }
  if (path.startsWith("browser://")) {
    const name = decodeURIComponent(path.slice("browser://".length));
    return { path, name, dir: "browser://", content: "" };
  }
  throw new Error("浏览器预览模式只能打开示例文档或本地选择过的文件。");
}

function downloadText(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickBrowserFile(): Promise<DocumentFile | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".md,.markdown,.mdx,.txt,text/markdown,text/plain";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      file.text().then((content) => {
        const path = `browser://${encodeURIComponent(file.name)}`;
        const docs = storedDocs();
        docs[path] = content;
        writeJSON(DOCS_KEY, docs);
        resolve({
          path,
          name: file.name,
          dir: "browser://",
          content,
        });
      });
    };
    input.click();
  });
}

export async function bootstrap(): Promise<{
  settings: AppSettings;
  configDir: string;
  version: string;
}> {
  if (!isDesktop) {
    return {
      settings: browserSettings(),
      configDir: "浏览器预览模式",
      version: "0.1.0",
    };
  }
  const data = await GoApp.Bootstrap();
  return {
    settings: data.settings as unknown as AppSettings,
    configDir: data.configDir,
    version: data.version,
  };
}

export async function openFileDialog(): Promise<DocumentFile | null> {
  if (!isDesktop) return pickBrowserFile();
  const doc = await GoApp.OpenFile();
  return doc ? (doc as unknown as DocumentFile) : null;
}

export async function readDocument(path: string): Promise<DocumentFile> {
  if (!isDesktop) return browserDocument(path);
  return (await GoApp.ReadDocument(path)) as unknown as DocumentFile;
}

export async function saveDocument(
  path: string,
  content: string,
): Promise<AppSettings> {
  if (!isDesktop) {
    const docs = storedDocs();
    docs[path] = content;
    writeJSON(DOCS_KEY, docs);
    const settings = browserSettings();
    settings.lastFile = path;
    const name = demoDocs[path]?.name ?? path.split("/").filter(Boolean).pop() ?? path;
    settings.recent = [
      { path, name, openedAt: Date.now() },
      ...settings.recent.filter((item) => item.path !== path),
    ].slice(0, 20);
    saveBrowserSettings(settings);
    return settings;
  }
  const settings = await GoApp.SaveDocument(path, content);
  return settings as unknown as AppSettings;
}

export async function saveDocumentAs(
  content: string,
  suggestedName: string,
): Promise<DocumentFile | null> {
  if (!isDesktop) {
    downloadText(suggestedName, content, "text/markdown;charset=utf-8");
    const path = `browser://${encodeURIComponent(suggestedName)}`;
    const docs = storedDocs();
    docs[path] = content;
    writeJSON(DOCS_KEY, docs);
    return { path, name: suggestedName, dir: "browser://", content };
  }
  const doc = await GoApp.SaveDocumentAs(content, suggestedName);
  return doc ? (doc as unknown as DocumentFile) : null;
}

export async function exportHTML(
  html: string,
  suggestedName: string,
): Promise<string | null> {
  if (!isDesktop) {
    downloadText(suggestedName.replace(/\.md$/i, "") + ".html", html, "text/html;charset=utf-8");
    return suggestedName;
  }
  return (await GoApp.ExportHTML(html, suggestedName)) || null;
}

export async function openFolderDialog(): Promise<Workspace | null> {
  if (!isDesktop) {
    return { root: demoTree.path, name: demoTree.name, tree: demoTree };
  }
  const ws = await GoApp.OpenFolder();
  return ws ? (ws as unknown as Workspace) : null;
}

export async function loadWorkspace(root: string): Promise<Workspace> {
  if (!isDesktop) {
    return { root: demoTree.path, name: demoTree.name, tree: demoTree };
  }
  return (await GoApp.LoadWorkspace(root)) as unknown as Workspace;
}

export async function refreshWorkspace(root: string): Promise<Workspace> {
  if (!isDesktop) {
    return { root: demoTree.path, name: demoTree.name, tree: demoTree };
  }
  return (await GoApp.RefreshWorkspace(root)) as unknown as Workspace;
}

export async function savePreferences(
  prefs: Preferences,
): Promise<AppSettings> {
  if (!isDesktop) {
    const settings = { ...browserSettings(), ...prefs };
    saveBrowserSettings(settings);
    return settings;
  }
  return (await GoApp.SavePreferences(
    prefs as unknown as Parameters<typeof GoApp.SavePreferences>[0],
  )) as unknown as AppSettings;
}

export async function addRecent(path: string): Promise<AppSettings> {
  if (!isDesktop) {
    const settings = browserSettings();
    settings.lastFile = path;
    return settings;
  }
  return (await GoApp.AddRecent(path)) as unknown as AppSettings;
}

export async function removeRecent(path: string): Promise<AppSettings> {
  if (!isDesktop) {
    const settings = browserSettings();
    settings.recent = settings.recent.filter((item) => item.path !== path);
    saveBrowserSettings(settings);
    return settings;
  }
  return (await GoApp.RemoveRecent(path)) as unknown as AppSettings;
}

export async function clearRecent(): Promise<AppSettings> {
  if (!isDesktop) {
    const settings = browserSettings();
    settings.recent = [];
    saveBrowserSettings(settings);
    return settings;
  }
  return (await GoApp.ClearRecent()) as unknown as AppSettings;
}

export function setDirty(dirty: boolean) {
  if (isDesktop) void GoApp.SetDirty(dirty);
}

export function setWindowTitle(title: string) {
  if (isDesktop) {
    void GoApp.SetTitle(title);
    return;
  }
  document.title = title;
}

export function quit() {
  if (isDesktop) void GoApp.Quit();
}

export function toggleMaximise() {
  if (isDesktop) WindowToggleMaximise();
}

export function printWindow() {
  if (isDesktop) {
    void GoApp.PrintWindow();
    return;
  }
  window.print();
}

export function openExternal(url: string) {
  if (isDesktop) {
    void GoApp.OpenExternal(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export function revealInFinder(path: string) {
  if (isDesktop) void GoApp.RevealInFinder(path);
}

export function onFileDrop(handler: (paths: string[]) => void): () => void {
  if (!isDesktop) return () => undefined;
  OnFileDrop((_x, _y, paths) => handler(paths), false);
  return () => OnFileDropOff();
}

export function onCloseRequested(handler: () => void): () => void {
  if (!isDesktop) return () => undefined;
  return EventsOn("app:close-requested", handler);
}

export function samplePath(): string {
  return DEMO_ROOT + "/欢迎.md";
}

export function sampleDocument(): DocumentFile {
  return sampleDoc;
}

export function localAssetURL(path: string): string {
  return `/__local?path=${encodeURIComponent(path)}`;
}

export function demoWorkspace(): Workspace {
  return { root: DEMO_ROOT, name: demoTree.name, tree: demoTree as TreeNode };
}
