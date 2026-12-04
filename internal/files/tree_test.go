package files

import (
	"os"
	"path/filepath"
	"testing"
)

func TestTreeKeepsMarkdownAndSkipsNoise(t *testing.T) {
	root := t.TempDir()
	write := func(rel, body string) {
		path := filepath.Join(root, rel)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("a.md", "# a")
	write("b.txt", "b")
	write("c.png", "png")
	write(".hidden.md", "hidden")
	write("node_modules/dep.md", "dep")
	write("notes/one.md", "one")
	write("notes/deep/two.markdown", "two")

	tree, err := Tree(root)
	if err != nil {
		t.Fatal(err)
	}
	if tree.Name != filepath.Base(root) || !tree.IsDir {
		t.Fatalf("unexpected root: %+v", tree)
	}
	if len(tree.Children) != 3 {
		t.Fatalf("expected 3 root entries, got %d: %+v", len(tree.Children), tree.Children)
	}
	if !tree.Children[0].IsDir || tree.Children[0].Name != "notes" {
		t.Fatalf("directories should sort first: %+v", tree.Children[0])
	}
	if tree.Children[1].Name != "a.md" || tree.Children[2].Name != "b.txt" {
		t.Fatalf("unexpected file order: %+v / %+v", tree.Children[1], tree.Children[2])
	}
	if len(tree.Children[0].Children) != 2 {
		t.Fatalf("nested tree missing: %+v", tree.Children[0].Children)
	}
	var deep *Node
	for _, child := range tree.Children[0].Children {
		if child.IsDir && child.Name == "deep" {
			deep = child
		}
	}
	if deep == nil || len(deep.Children) != 1 || deep.Children[0].Name != "two.markdown" {
		t.Fatalf("deep tree missing: %+v", deep)
	}
}

func TestTreeRejectsFileRoot(t *testing.T) {
	root := filepath.Join(t.TempDir(), "a.md")
	if err := os.WriteFile(root, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := Tree(root); err == nil {
		t.Fatal("expected an error when root is a file")
	}
}

func TestWriteTextCreatesParentsAndOverwrites(t *testing.T) {
	root := t.TempDir()
	path := filepath.Join(root, "nested", "note.md")
	if err := WriteText(path, "first"); err != nil {
		t.Fatal(err)
	}
	if err := WriteText(path, "second"); err != nil {
		t.Fatal(err)
	}
	got, err := ReadText(path)
	if err != nil {
		t.Fatal(err)
	}
	if got != "second" {
		t.Fatalf("got %q, want second", got)
	}
}
