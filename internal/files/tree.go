package files

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

const (
	MaxFileSize = 32 << 20
	maxDepth    = 10
	maxNodes    = 4000
)

var markdownExt = map[string]bool{
	".md":       true,
	".markdown": true,
	".mdown":    true,
	".mkd":      true,
	".mdx":      true,
	".txt":      true,
}

var skippedDirs = map[string]bool{
	"node_modules": true,
	".git":         true,
	".svn":         true,
	".hg":          true,
	".obsidian":    true,
	".trash":       true,
	"vendor":       true,
	"dist":         true,
	"build":        true,
	".next":        true,
	".cache":       true,
	"Library":      true,
}

// Node is one entry in the workspace tree returned to the frontend.
type Node struct {
	Name     string  `json:"name"`
	Path     string  `json:"path"`
	IsDir    bool    `json:"isDir"`
	Children []*Node `json:"children,omitempty"`
}

// treeBuilder carries the node budget so a pathological folder cannot hang the
// window before the UI has a chance to render.
type treeBuilder struct {
	count int
}

// Tree scans root and returns a directory tree containing only Markdown-ish
// files. Hidden folders and build output are skipped.
func Tree(root string) (*Node, error) {
	info, err := os.Stat(root)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("%s is not a folder", root)
	}
	b := &treeBuilder{}
	children, err := b.readDir(root, 1)
	if err != nil {
		return nil, err
	}
	return &Node{
		Name:     filepath.Base(root),
		Path:     root,
		IsDir:    true,
		Children: children,
	}, nil
}

func (b *treeBuilder) readDir(dir string, depth int) ([]*Node, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	nodes := make([]*Node, 0, len(entries))
	for _, entry := range entries {
		if b.count >= maxNodes {
			break
		}
		name := entry.Name()
		if strings.HasPrefix(name, ".") {
			continue
		}
		full := filepath.Join(dir, name)
		if entry.IsDir() {
			if skippedDirs[name] {
				continue
			}
			if depth >= maxDepth {
				continue
			}
			children, err := b.readDir(full, depth+1)
			if err != nil {
				continue
			}
			nodes = append(nodes, &Node{Name: name, Path: full, IsDir: true, Children: children})
			b.count++
			continue
		}
		if !markdownExt[strings.ToLower(filepath.Ext(name))] {
			continue
		}
		nodes = append(nodes, &Node{Name: name, Path: full, IsDir: false})
		b.count++
	}
	sort.SliceStable(nodes, func(i, j int) bool {
		if nodes[i].IsDir != nodes[j].IsDir {
			return nodes[i].IsDir
		}
		return strings.ToLower(nodes[i].Name) < strings.ToLower(nodes[j].Name)
	})
	return nodes, nil
}

// ReadText reads a UTF-8 text file with a size ceiling.
func ReadText(path string) (string, error) {
	info, err := os.Stat(path)
	if err != nil {
		return "", err
	}
	if info.IsDir() {
		return "", fmt.Errorf("%s is a folder", path)
	}
	if info.Size() > MaxFileSize {
		return "", fmt.Errorf("file is larger than %d MB", MaxFileSize>>20)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	return string(data), nil
}

// WriteText writes atomically so a crash mid-save cannot truncate a draft.
func WriteText(path, content string) error {
	if strings.TrimSpace(path) == "" {
		return errors.New("empty path")
	}
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	mode := os.FileMode(0o644)
	if info, err := os.Stat(path); err == nil {
		mode = info.Mode().Perm()
	}
	tmp, err := os.CreateTemp(dir, ".mdreviewer-*.tmp")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)
	if _, err := tmp.WriteString(content); err != nil {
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
	if err := os.Chmod(tmpName, mode); err != nil {
		return err
	}
	return os.Rename(tmpName, path)
}
