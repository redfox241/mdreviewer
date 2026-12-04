import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useStore } from "./store";
import * as bridge from "./lib/bridge";
import { lockSync } from "./lib/bus";
import { TitleBar } from "./components/TitleBar";
import { TabStrip } from "./components/TabStrip";
import { Sidebar } from "./components/Sidebar";
import { EditorPane } from "./components/EditorPane";
import { PreviewPane } from "./components/PreviewPane";
import { StatusBar } from "./components/StatusBar";
import { Welcome } from "./components/Welcome";
import { SettingsPanel } from "./components/SettingsPanel";
import { ExportMenu } from "./components/ExportMenu";
import { Modal } from "./components/Modal";
import { Toasts } from "./components/Toasts";
import { isDirty } from "./lib/types";

function useSystemDark(): boolean {
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
  );
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const onChange = () => setSystemDark(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return systemDark;
}

export function App() {
  const booted = useStore((state) => state.booted);
  const docs = useStore((state) => state.docs);
  const activeId = useStore((state) => state.activeId);
  const settings = useStore((state) => state.settings);
  const workspace = useStore((state) => state.workspace);
  const viewMode = useStore((state) => state.viewMode);
  const sidebarTab = useStore((state) => state.sidebarTab);
  const splitRatio = useStore((state) => state.splitRatio);
  const settingsOpen = useStore((state) => state.settingsOpen);
  const exportOpen = useStore((state) => state.exportOpen);
  const modal = useStore((state) => state.modal);
  const toasts = useStore((state) => state.toasts);
  const printing = useStore((state) => state.printing);
  const version = useStore((state) => state.version);
  const configDir = useStore((state) => state.configDir);

  const [resizing, setResizing] = useState(false);
  const splitRef = useRef<HTMLDivElement>(null);
  const systemDark = useSystemDark();
  const dark =
    settings.theme === "dark" ||
    (settings.theme === "system" && systemDark);

  const activeTab = docs.find((tab) => tab.id === activeId);
  const activeDirty = activeTab ? isDirty(activeTab) : false;
  const anyDirty = docs.some(isDirty);
  const sidebarOpen = settings.showSidebar;

  const store = useStore.getState;

  useEffect(() => {
    void store().boot();
  }, [store]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("mdreviewer.theme", settings.theme);
    } catch {
      /* ignore */
    }
  }, [dark, settings.theme]);

  useEffect(() => {
    const dirty = anyDirty;
    bridge.setDirty(dirty);
  }, [anyDirty]);

  useEffect(() => {
    const title = activeTab
      ? `${activeTab.name}${activeDirty ? " •" : ""} — mdreviewer`
      : "mdreviewer";
    bridge.setWindowTitle(title);
  }, [activeTab?.name, activeDirty]);

  useEffect(() => {
    const offDrop = bridge.onFileDrop((paths) => {
      void store().openDropped(paths);
    });
    const offClose = bridge.onCloseRequested(() => {
      store().closeRequested();
    });
    return () => {
      offDrop();
      offClose();
    };
  }, [store]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) {
        if (event.key === "Escape") {
          const state = store();
          if (state.settingsOpen) state.setSettingsOpen(false);
          if (state.exportOpen) state.setExportOpen(false);
        }
        return;
      }
      const key = event.key.toLowerCase();
      const state = store();
      if (key === "s") {
        event.preventDefault();
        void (event.shiftKey ? state.saveAs() : state.save());
      } else if (key === "o") {
        event.preventDefault();
        if (event.shiftKey) void state.openFolderDialog();
        else void state.openDialog();
      } else if (key === "n") {
        event.preventDefault();
        state.newDoc();
      } else if (key === "w") {
        event.preventDefault();
        if (state.activeId) state.closeTab(state.activeId);
      } else if (key === "p") {
        event.preventDefault();
        state.print();
      } else if (key === "e" && event.shiftKey) {
        event.preventDefault();
        void state.exportHTML();
      } else if (key === ",") {
        event.preventDefault();
        state.setSettingsOpen(!state.settingsOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);

  useEffect(() => {
    if (!printing) return;
    const previousTheme = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = "light";
    document.body.classList.add("is-printing");
    let finished = false;
    let timer = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      document.body.classList.remove("is-printing");
      document.documentElement.dataset.theme = previousTheme ?? "light";
      store().setPrinting(false);
    };
    const onAfterPrint = () => finish();
    window.addEventListener("afterprint", onAfterPrint);
    timer = window.setTimeout(() => {
      bridge.printWindow();
      window.setTimeout(finish, 1500);
    }, 650);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", onAfterPrint);
      document.body.classList.remove("is-printing");
      document.documentElement.dataset.theme = previousTheme ?? "light";
    };
  }, [printing, store]);

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    setResizing(true);
    lockSync(220);
    const onMove = (moveEvent: PointerEvent) => {
      const rect = splitRef.current?.getBoundingClientRect();
      if (!rect) return;
      const ratio = (moveEvent.clientX - rect.left) / rect.width;
      store().setSplitRatio(ratio);
    };
    const onUp = () => {
      setResizing(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.classList.remove("is-resizing");
    };
    document.body.classList.add("is-resizing");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const showEditor = viewMode !== "preview" && !printing;
  const showPreview = viewMode !== "editor" || printing;
  const split = viewMode === "split" && !printing;

  if (!booted) {
    return (
      <div className="boot-screen">
        <span className="boot-mark">mdreviewer</span>
        <span className="boot-note">正在整理桌面…</span>
      </div>
    );
  }

  return (
    <div
      className={`app ${resizing ? "is-resizing" : ""} ${printing ? "is-printing" : ""}`}
      data-theme={dark ? "dark" : "light"}
    >
      <TitleBar
        tab={activeTab}
        viewMode={viewMode}
        sidebarOpen={sidebarOpen}
        dark={dark}
        onViewMode={(mode) => store().setViewMode(mode)}
        onToggleSidebar={() => store().toggleSidebar()}
        onToggleTheme={() => store().toggleTheme()}
        onExport={() => store().setExportOpen(!exportOpen)}
        onSettings={() => store().setSettingsOpen(!settingsOpen)}
        onToggleMaximise={() => bridge.toggleMaximise()}
      />

      {docs.length ? (
        <TabStrip
          docs={docs}
          activeId={activeId}
          onActivate={(id) => store().setActive(id)}
          onClose={(id) => store().closeTab(id)}
          onNew={() => store().newDoc()}
        />
      ) : null}

      <div className="app-body">
        {docs.length ? (
          <div className="workspace">
            {sidebarOpen ? (
              <Sidebar
                tab={activeTab}
                workspace={workspace}
                tabId={sidebarTab}
                recent={settings.recent}
                onTab={(tab) => store().setSidebarTab(tab)}
                onOpenPath={(path) => void store().openDocByPath(path)}
                onOpenDialog={() => void store().openDialog()}
                onOpenFolder={() => void store().openFolderDialog()}
                onRefresh={() => void store().refreshWorkspace()}
                onRemoveRecent={(path) => void store().removeRecent(path)}
                onClose={() => store().updatePreferences({ showSidebar: false })}
              />
            ) : null}

            <div className="panes" ref={splitRef}>
              {showEditor && activeTab ? (
                <section
                  className="editor-pane"
                  style={split ? { flex: `0 0 ${splitRatio * 100}%` } : undefined}
                >
                  <EditorPane
                    tab={activeTab}
                    dark={dark}
                    fontSize={settings.editorFontSize}
                    syncScroll={settings.syncScroll}
                    onChange={(content) => store().setContent(activeTab.id, content)}
                    onSave={() => void store().save()}
                    onSaveAs={() => void store().saveAs()}
                  />
                </section>
              ) : null}

              {showEditor && showPreview ? (
                <div
                  className="split-handle"
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="调整原稿与成稿的宽度"
                  tabIndex={0}
                  onPointerDown={startResize}
                  onDoubleClick={() => store().setSplitRatio(0.5)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      store().setSplitRatio(splitRatio - 0.02);
                    } else if (event.key === "ArrowRight") {
                      event.preventDefault();
                      store().setSplitRatio(splitRatio + 0.02);
                    }
                  }}
                >
                  <span className="split-grip" />
                </div>
              ) : null}

              {showPreview && activeTab ? (
                <section className="preview-region">
                  <PreviewPane
                    key={activeTab.id}
                    content={activeTab.content}
                    docDir={activeTab.dir}
                    prefs={settings}
                    dark={printing ? false : dark}
                    syncScroll={settings.syncScroll}
                    onOpenLink={(href) => store().openLink(href)}
                  />
                </section>
              ) : null}
            </div>
          </div>
        ) : (
          <Welcome
            recent={settings.recent}
            onOpenFile={() => void store().openDialog()}
            onOpenFolder={() => void store().openFolderDialog()}
            onNew={() => store().newDoc()}
            onOpenSample={() => store().openSample()}
            onOpenPath={(path) => void store().openDocByPath(path)}
            onRemoveRecent={(path) => void store().removeRecent(path)}
            onClearRecent={() => void store().clearRecent()}
          />
        )}
      </div>

      {activeTab ? <StatusBar tab={activeTab} /> : null}

      {settingsOpen ? (
        <>
          <div className="popover-scrim" onClick={() => store().setSettingsOpen(false)} />
          <SettingsPanel
            prefs={settings}
            configDir={configDir}
            version={version}
            onUpdate={(partial) => store().updatePreferences(partial)}
            onClose={() => store().setSettingsOpen(false)}
            onRevealConfig={() => bridge.revealInFinder(configDir)}
          />
        </>
      ) : null}

      {exportOpen ? (
        <>
          <div className="popover-scrim" onClick={() => store().setExportOpen(false)} />
          <ExportMenu
            canExport={Boolean(activeTab)}
            canReveal={Boolean(activeTab?.path)}
            onExportHTML={() => void store().exportHTML()}
            onPrint={() => store().print()}
            onReveal={() => {
              store().setExportOpen(false);
              if (activeTab?.path) bridge.revealInFinder(activeTab.path);
              else store().showToast("先保存这份文档，才能定位文件。", "info");
            }}
            onClose={() => store().setExportOpen(false)}
          />
        </>
      ) : null}

      <Modal
        modal={modal}
        docs={docs}
        onCloseTab={(save) => void store().confirmCloseTab(save)}
        onQuit={(save) => void store().confirmQuit(save)}
        onCancel={() => store().cancelModal()}
      />
      <Toasts toasts={toasts} onDismiss={(id) => store().dismissToast(id)} />
    </div>
  );
}
