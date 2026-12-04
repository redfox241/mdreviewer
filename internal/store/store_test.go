package store

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadReturnsDefaults(t *testing.T) {
	cfg, err := New(t.TempDir()).Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Theme != "system" || cfg.FontSize != 17 || cfg.Measure != 72 {
		t.Fatalf("unexpected defaults: %+v", cfg)
	}
	if cfg.Recent == nil {
		t.Fatal("recent list should be initialized")
	}
}

func TestSaveAndLoadPreferences(t *testing.T) {
	dir := t.TempDir()
	s := New(dir)
	cfg := Default()
	cfg = s.ApplyPreferences(cfg, Preferences{
		Theme:          "dark",
		PreviewFont:    "sans",
		FontSize:       21,
		LineHeight:     1.9,
		Measure:        88,
		EditorFontSize: 16,
		SyncScroll:     false,
		AutoSave:       true,
		ShowSidebar:    false,
	})
	if err := s.Save(cfg); err != nil {
		t.Fatal(err)
	}
	loaded, err := New(dir).Load()
	if err != nil {
		t.Fatal(err)
	}
	if loaded.Theme != "dark" || loaded.PreviewFont != "sans" || loaded.FontSize != 21 {
		t.Fatalf("preferences did not round-trip: %+v", loaded)
	}
	if loaded.SyncScroll || !loaded.AutoSave || loaded.ShowSidebar {
		t.Fatalf("booleans did not round-trip: %+v", loaded)
	}
}

func TestApplyPreferencesClampsValues(t *testing.T) {
	cfg := Default()
	cfg = New(t.TempDir()).ApplyPreferences(cfg, Preferences{
		Theme:          "neon",
		PreviewFont:    "comic",
		FontSize:       90,
		LineHeight:     0.2,
		Measure:        400,
		EditorFontSize: 2,
	})
	if cfg.Theme != "system" || cfg.PreviewFont != "serif" {
		t.Fatalf("invalid enums should fall back: %+v", cfg)
	}
	if cfg.FontSize != 26 || cfg.LineHeight != 1.4 || cfg.Measure != 100 || cfg.EditorFontSize != 12 {
		t.Fatalf("values were not clamped: %+v", cfg)
	}
}

func TestRecentFilesAreOrderedAndPruned(t *testing.T) {
	dir := t.TempDir()
	s := New(dir)
	cfg := Default()

	first := filepath.Join(dir, "first.md")
	second := filepath.Join(dir, "second.md")
	for _, path := range []string{first, second} {
		if err := os.WriteFile(path, []byte("x"), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	cfg = s.AddRecent(cfg, first, "first.md")
	cfg = s.AddRecent(cfg, second, "second.md")
	cfg = s.AddRecent(cfg, first, "first.md")
	if len(cfg.Recent) != 2 || cfg.Recent[0].Path != first {
		t.Fatalf("recent should move the reopened file to the top: %+v", cfg.Recent)
	}

	if err := os.Remove(second); err != nil {
		t.Fatal(err)
	}
	cfg = PruneRecent(cfg)
	if len(cfg.Recent) != 1 || cfg.Recent[0].Path != first {
		t.Fatalf("missing files should be pruned: %+v", cfg.Recent)
	}

	cfg = s.RemoveRecent(cfg, first)
	if len(cfg.Recent) != 0 || cfg.LastFile != "" {
		t.Fatalf("remove should clear the entry and last file: %+v", cfg)
	}
}
