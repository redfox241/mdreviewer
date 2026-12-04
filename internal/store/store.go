package store

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"
)

// Recent is one entry in the open-recently list.
type Recent struct {
	Path     string `json:"path"`
	Name     string `json:"name"`
	OpenedAt int64  `json:"openedAt"`
}

// Settings is everything mdreviewer persists between launches. Frontend
// preferences and backend bookkeeping live together in one small JSON file so
// users can inspect or delete it without touching their documents.
type Settings struct {
	Theme          string   `json:"theme"`
	PreviewFont    string   `json:"previewFont"`
	FontSize       int      `json:"fontSize"`
	LineHeight     float64  `json:"lineHeight"`
	Measure        int      `json:"measure"`
	EditorFontSize int      `json:"editorFontSize"`
	SyncScroll     bool     `json:"syncScroll"`
	AutoSave       bool     `json:"autoSave"`
	ShowSidebar    bool     `json:"showSidebar"`
	Workspace      string   `json:"workspace"`
	LastFile       string   `json:"lastFile"`
	Recent         []Recent `json:"recent"`
}

// Preferences is the subset the frontend is allowed to change. Keeping it
// separate prevents a stale frontend snapshot from clobbering recent files.
type Preferences struct {
	Theme          string  `json:"theme"`
	PreviewFont    string  `json:"previewFont"`
	FontSize       int     `json:"fontSize"`
	LineHeight     float64 `json:"lineHeight"`
	Measure        int     `json:"measure"`
	EditorFontSize int     `json:"editorFontSize"`
	SyncScroll     bool    `json:"syncScroll"`
	AutoSave       bool    `json:"autoSave"`
	ShowSidebar    bool    `json:"showSidebar"`
}

func Default() Settings {
	return Settings{
		Theme:          "system",
		PreviewFont:    "serif",
		FontSize:       17,
		LineHeight:     1.75,
		Measure:        72,
		EditorFontSize: 14,
		SyncScroll:     true,
		AutoSave:       false,
		ShowSidebar:    true,
		Recent:         []Recent{},
	}
}

type Store struct {
	path string
	mu   sync.Mutex
}

func New(configDir string) *Store {
	return &Store{path: filepath.Join(configDir, "settings.json")}
}

func (s *Store) Path() string { return s.path }

func (s *Store) Load() (Settings, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	cfg := Default()
	data, err := os.ReadFile(s.path)
	if errors.Is(err, os.ErrNotExist) {
		return cfg, nil
	}
	if err != nil {
		return cfg, err
	}
	if err := json.Unmarshal(data, &cfg); err != nil {
		return Default(), err
	}
	normalize(&cfg)
	return cfg, nil
}

func (s *Store) Save(cfg Settings) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	normalize(&cfg)
	return s.writeLocked(cfg)
}

func (s *Store) writeLocked(cfg Settings) error {
	if err := os.MkdirAll(filepath.Dir(s.path), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(s.path), "settings-*.json")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmpName, s.path)
}

func (s *Store) AddRecent(cfg Settings, path, name string) Settings {
	now := time.Now().UnixMilli()
	filtered := cfg.Recent[:0]
	for _, r := range cfg.Recent {
		if r.Path != path {
			filtered = append(filtered, r)
		}
	}
	cfg.Recent = append([]Recent{{Path: path, Name: name, OpenedAt: now}}, filtered...)
	cfg.LastFile = path
	if len(cfg.Recent) > 20 {
		cfg.Recent = cfg.Recent[:20]
	}
	return cfg
}

func (s *Store) RemoveRecent(cfg Settings, path string) Settings {
	filtered := cfg.Recent[:0]
	for _, r := range cfg.Recent {
		if r.Path != path {
			filtered = append(filtered, r)
		}
	}
	cfg.Recent = filtered
	if cfg.LastFile == path {
		cfg.LastFile = ""
	}
	return cfg
}

func (s *Store) ApplyPreferences(cfg Settings, p Preferences) Settings {
	if p.Theme != "" {
		cfg.Theme = p.Theme
	}
	if p.PreviewFont != "" {
		cfg.PreviewFont = p.PreviewFont
	}
	cfg.FontSize = p.FontSize
	cfg.LineHeight = p.LineHeight
	cfg.Measure = p.Measure
	cfg.EditorFontSize = p.EditorFontSize
	cfg.SyncScroll = p.SyncScroll
	cfg.AutoSave = p.AutoSave
	cfg.ShowSidebar = p.ShowSidebar
	normalize(&cfg)
	return cfg
}

// PruneRecent drops entries whose files no longer exist and keeps the list
// ordered by recency.
func PruneRecent(cfg Settings) Settings {
	kept := make([]Recent, 0, len(cfg.Recent))
	for _, r := range cfg.Recent {
		if info, err := os.Stat(r.Path); err == nil && !info.IsDir() {
			kept = append(kept, r)
		}
	}
	sort.SliceStable(kept, func(i, j int) bool { return kept[i].OpenedAt > kept[j].OpenedAt })
	cfg.Recent = kept
	return cfg
}

func normalize(cfg *Settings) {
	switch cfg.Theme {
	case "light", "dark", "system":
	default:
		cfg.Theme = "system"
	}
	switch cfg.PreviewFont {
	case "serif", "sans", "mono":
	default:
		cfg.PreviewFont = "serif"
	}
	cfg.FontSize = clamp(cfg.FontSize, 13, 26)
	cfg.LineHeight = clampF(cfg.LineHeight, 1.4, 2.2)
	cfg.Measure = clamp(cfg.Measure, 52, 100)
	cfg.EditorFontSize = clamp(cfg.EditorFontSize, 12, 20)
	if cfg.Recent == nil {
		cfg.Recent = []Recent{}
	}
}

func clamp(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func clampF(v, lo, hi float64) float64 {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}
