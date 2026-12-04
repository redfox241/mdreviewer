package main

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	goruntime "runtime"
	"strings"
	"sync"
	"sync/atomic"

	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"

	"mdreviewer/internal/files"
	"mdreviewer/internal/store"
)

const appVersion = "0.1.0"

// Document is a single Markdown file together with just enough metadata for
// the tab strip and window title.
type Document struct {
	Path    string `json:"path"`
	Name    string `json:"name"`
	Dir     string `json:"dir"`
	Content string `json:"content"`
}

// Workspace is a folder the user opened in the sidebar.
type Workspace struct {
	Root string       `json:"root"`
	Name string       `json:"name"`
	Tree *files.Node `json:"tree"`
}

// Bootstrap is the one call the frontend makes on startup.
type Bootstrap struct {
	Settings      store.Settings `json:"settings"`
	ConfigDir     string         `json:"configDir"`
	Version       string         `json:"version"`
	SettingsError string         `json:"settingsError"`
}

type App struct {
	ctx    context.Context
	cfgDir string
	store  *store.Store

	mu  sync.Mutex
	cfg store.Settings

	dirty      atomic.Bool
	allowClose atomic.Bool
}

func NewApp() *App {
	dir, err := os.UserConfigDir()
	if err != nil || dir == "" {
		dir = os.TempDir()
	}
	cfgDir := filepath.Join(dir, "mdreviewer")
	return &App{cfgDir: cfgDir, store: store.New(cfgDir)}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	cfg, err := a.store.Load()
	if err != nil {
		cfg = store.Default()
	}
	cfg = store.PruneRecent(cfg)
	a.mu.Lock()
	a.cfg = cfg
	a.mu.Unlock()
	_ = a.store.Save(cfg)
}

func (a *App) beforeClose(ctx context.Context) bool {
	if a.allowClose.Load() || !a.dirty.Load() {
		return false
	}
	wruntime.EventsEmit(ctx, "app:close-requested")
	return true
}

func (a *App) Bootstrap() Bootstrap {
	a.mu.Lock()
	cfg := a.cfg
	a.mu.Unlock()
	return Bootstrap{
		Settings:  cfg,
		ConfigDir: a.cfgDir,
		Version:   appVersion,
	}
}

func (a *App) SetDirty(dirty bool) {
	a.dirty.Store(dirty)
}

// Quit bypasses the unsaved-changes guard. The frontend only calls it after
// the save/discard dialog has been answered.
func (a *App) Quit() {
	a.allowClose.Store(true)
	if a.ctx != nil {
		wruntime.Quit(a.ctx)
	}
}

func (a *App) SetTitle(title string) {
	if a.ctx == nil {
		return
	}
	if strings.TrimSpace(title) == "" {
		title = "mdreviewer"
	}
	wruntime.WindowSetTitle(a.ctx, title)
}

// PrintWindow hands the current web view to the system print panel, where the
// user can pick a printer or "Save as PDF".
func (a *App) PrintWindow() {
	if a.ctx == nil {
		return
	}
	wruntime.WindowPrint(a.ctx)
}

// serveHTTP exposes local images referenced by relative Markdown paths. The
// app is a local tool, so arbitrary absolute paths are intended; nothing is
// reachable from outside the machine.
func (a *App) serveHTTP(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/__local" {
		http.NotFound(w, r)
		return
	}
	path := r.URL.Query().Get("path")
	if strings.TrimSpace(path) == "" {
		http.Error(w, "missing path", http.StatusBadRequest)
		return
	}
	info, err := os.Stat(path)
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	http.ServeFile(w, r, path)
}

func (a *App) Settings() store.Settings {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.cfg
}

func (a *App) SavePreferences(prefs store.Preferences) store.Settings {
	a.mu.Lock()
	a.cfg = a.store.ApplyPreferences(a.cfg, prefs)
	cfg := a.cfg
	a.mu.Unlock()
	_ = a.store.Save(cfg)
	return cfg
}

func (a *App) AddRecent(path string) store.Settings {
	return a.updateRecent(func(cfg store.Settings) store.Settings {
		return a.store.AddRecent(cfg, path, filepath.Base(path))
	})
}

func (a *App) RemoveRecent(path string) store.Settings {
	return a.updateRecent(func(cfg store.Settings) store.Settings {
		return a.store.RemoveRecent(cfg, path)
	})
}

func (a *App) ClearRecent() store.Settings {
	return a.updateRecent(func(cfg store.Settings) store.Settings {
		cfg.Recent = []store.Recent{}
		cfg.LastFile = ""
		return cfg
	})
}

func (a *App) updateRecent(fn func(store.Settings) store.Settings) store.Settings {
	a.mu.Lock()
	a.cfg = fn(a.cfg)
	cfg := a.cfg
	a.mu.Unlock()
	_ = a.store.Save(cfg)
	return cfg
}

func (a *App) OpenFile() (*Document, error) {
	if a.ctx == nil {
		return nil, fmt.Errorf("application is not ready")
	}
	path, err := wruntime.OpenFileDialog(a.ctx, wruntime.OpenDialogOptions{
		Title: "打开 Markdown 文件",
		Filters: []wruntime.FileFilter{
			{DisplayName: "Markdown", Pattern: "*.md;*.markdown;*.mdx;*.mdown;*.mkd;*.txt"},
			{DisplayName: "所有文件", Pattern: "*.*"},
		},
	})
	if err != nil || path == "" {
		return nil, err
	}
	return a.ReadDocument(path)
}

func (a *App) ReadDocument(path string) (*Document, error) {
	content, err := files.ReadText(path)
	if err != nil {
		return nil, err
	}
	abs, err := filepath.Abs(path)
	if err != nil {
		abs = path
	}
	a.AddRecent(abs)
	return &Document{
		Path:    abs,
		Name:    filepath.Base(abs),
		Dir:     filepath.Dir(abs),
		Content: content,
	}, nil
}

func (a *App) SaveDocument(path, content string) (store.Settings, error) {
	if strings.TrimSpace(path) == "" {
		return a.Settings(), fmt.Errorf("document has no path")
	}
	if err := files.WriteText(path, content); err != nil {
		return a.Settings(), err
	}
	return a.AddRecent(path), nil
}

func (a *App) SaveDocumentAs(content, suggestedName string) (*Document, error) {
	if a.ctx == nil {
		return nil, fmt.Errorf("application is not ready")
	}
	if strings.TrimSpace(suggestedName) == "" {
		suggestedName = "未命名.md"
	}
	path, err := wruntime.SaveFileDialog(a.ctx, wruntime.SaveDialogOptions{
		Title:           "另存为",
		DefaultFilename: suggestedName,
		Filters: []wruntime.FileFilter{
			{DisplayName: "Markdown", Pattern: "*.md"},
			{DisplayName: "纯文本", Pattern: "*.txt"},
			{DisplayName: "所有文件", Pattern: "*.*"},
		},
	})
	if err != nil || path == "" {
		return nil, err
	}
	if err := files.WriteText(path, content); err != nil {
		return nil, err
	}
	a.AddRecent(path)
	return &Document{
		Path:    path,
		Name:    filepath.Base(path),
		Dir:     filepath.Dir(path),
		Content: content,
	}, nil
}

func (a *App) ExportHTML(html, suggestedName string) (string, error) {
	if a.ctx == nil {
		return "", fmt.Errorf("application is not ready")
	}
	if strings.TrimSpace(suggestedName) == "" {
		suggestedName = "document.html"
	}
	suggestedName = strings.TrimSuffix(suggestedName, filepath.Ext(suggestedName)) + ".html"
	path, err := wruntime.SaveFileDialog(a.ctx, wruntime.SaveDialogOptions{
		Title:           "导出 HTML",
		DefaultFilename: suggestedName,
		Filters: []wruntime.FileFilter{
			{DisplayName: "HTML", Pattern: "*.html"},
		},
	})
	if err != nil || path == "" {
		return "", err
	}
	if err := files.WriteText(path, html); err != nil {
		return "", err
	}
	return path, nil
}

func (a *App) OpenFolder() (*Workspace, error) {
	if a.ctx == nil {
		return nil, fmt.Errorf("application is not ready")
	}
	path, err := wruntime.OpenDirectoryDialog(a.ctx, wruntime.OpenDialogOptions{
		Title: "打开文件夹",
	})
	if err != nil || path == "" {
		return nil, err
	}
	return a.LoadWorkspace(path)
}

func (a *App) LoadWorkspace(root string) (*Workspace, error) {
	info, err := os.Stat(root)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("%s is not a folder", root)
	}
	tree, err := files.Tree(root)
	if err != nil {
		return nil, err
	}
	a.mu.Lock()
	a.cfg.Workspace = root
	a.mu.Unlock()
	_ = a.store.Save(a.Settings())
	return &Workspace{Root: root, Name: filepath.Base(root), Tree: tree}, nil
}

func (a *App) RefreshWorkspace(root string) (*Workspace, error) {
	return a.LoadWorkspace(root)
}

func (a *App) OpenExternal(url string) {
	if a.ctx == nil {
		return
	}
	lower := strings.ToLower(strings.TrimSpace(url))
	if strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://") || strings.HasPrefix(lower, "mailto:") {
		wruntime.BrowserOpenURL(a.ctx, url)
	}
}

func (a *App) RevealInFinder(path string) error {
	if path == "" {
		return fmt.Errorf("empty path")
	}
	switch goruntime.GOOS {
	case "darwin":
		return exec.Command("open", "-R", path).Start()
	case "windows":
		return exec.Command("explorer", "/select,", path).Start()
	default:
		return exec.Command("xdg-open", filepath.Dir(path)).Start()
	}
}

func (a *App) ConfigDir() string { return a.cfgDir }
