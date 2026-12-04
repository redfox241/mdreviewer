import { useEffect, useRef } from "react";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  EditorView,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  placeholder,
  rectangularSelection,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  deleteMarkupBackward,
  insertNewlineContinueMarkup,
  markdown,
  markdownLanguage,
} from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import {
  HighlightStyle,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  highlightSelectionMatches,
  search,
  searchKeymap,
} from "@codemirror/search";
import { tags } from "@lezer/highlight";
import {
  cursorChannel,
  editorScrollChannel,
  jumpChannel,
  lockSync,
  previewScrollChannel,
  syncLocked,
} from "../lib/bus";
import type { Tab } from "../lib/types";

interface EditorPaneProps {
  tab: Tab;
  dark: boolean;
  fontSize: number;
  syncScroll: boolean;
  onChange: (content: string) => void;
  onSave: () => void;
  onSaveAs: () => void;
}

const markdownHighlight = HighlightStyle.define([
  { tag: tags.heading1, color: "var(--ink)", fontWeight: "700", fontSize: "1.16em" },
  { tag: tags.heading2, color: "var(--ink)", fontWeight: "700", fontSize: "1.08em" },
  { tag: tags.heading3, color: "var(--ink)", fontWeight: "650" },
  { tag: [tags.heading4, tags.heading5, tags.heading6], color: "var(--ink-2)", fontWeight: "600" },
  { tag: tags.strong, color: "var(--ink)", fontWeight: "700" },
  { tag: tags.emphasis, color: "var(--ink)", fontStyle: "italic" },
  { tag: tags.strikethrough, color: "var(--ink-3)", textDecoration: "line-through" },
  { tag: tags.link, color: "var(--accent)", textDecoration: "underline" },
  { tag: tags.url, color: "var(--ink-3)" },
  { tag: tags.monospace, color: "#9a5b33" },
  { tag: tags.quote, color: "var(--ink-2)", fontStyle: "italic" },
  { tag: tags.list, color: "var(--ink-2)" },
  { tag: tags.meta, color: "var(--ink-3)" },
  { tag: tags.processingInstruction, color: "var(--accent)" },
  { tag: tags.contentSeparator, color: "var(--line-strong)" },
  { tag: tags.comment, color: "var(--ink-3)", fontStyle: "italic" },
  { tag: tags.keyword, color: "#8a4b65" },
  { tag: tags.string, color: "#4f6b52" },
  { tag: tags.number, color: "#9a5b33" },
  { tag: tags.bool, color: "#9a5b33" },
  { tag: tags.function(tags.variableName), color: "#3f5f7a" },
  { tag: tags.typeName, color: "#7a5c8a" },
  { tag: tags.className, color: "#3f5f7a" },
  { tag: tags.propertyName, color: "#6a5a7d" },
  { tag: tags.operator, color: "var(--ink-2)" },
]);

const darkHighlight = HighlightStyle.define([
  { tag: tags.heading1, color: "var(--ink)", fontWeight: "700", fontSize: "1.16em" },
  { tag: tags.heading2, color: "var(--ink)", fontWeight: "700", fontSize: "1.08em" },
  { tag: tags.heading3, color: "var(--ink)", fontWeight: "650" },
  { tag: [tags.heading4, tags.heading5, tags.heading6], color: "var(--ink-2)", fontWeight: "600" },
  { tag: tags.strong, color: "var(--ink)", fontWeight: "700" },
  { tag: tags.emphasis, color: "var(--ink)", fontStyle: "italic" },
  { tag: tags.strikethrough, color: "var(--ink-3)", textDecoration: "line-through" },
  { tag: tags.link, color: "var(--accent)", textDecoration: "underline" },
  { tag: tags.url, color: "var(--ink-3)" },
  { tag: tags.monospace, color: "#e0a97f" },
  { tag: tags.quote, color: "var(--ink-2)", fontStyle: "italic" },
  { tag: tags.list, color: "var(--ink-2)" },
  { tag: tags.meta, color: "var(--ink-3)" },
  { tag: tags.processingInstruction, color: "var(--accent)" },
  { tag: tags.contentSeparator, color: "var(--line-strong)" },
  { tag: tags.comment, color: "var(--ink-3)", fontStyle: "italic" },
  { tag: tags.keyword, color: "#d79bb4" },
  { tag: tags.string, color: "#a6c7a9" },
  { tag: tags.number, color: "#e0a97f" },
  { tag: tags.bool, color: "#e0a97f" },
  { tag: tags.function(tags.variableName), color: "#9dbfd8" },
  { tag: tags.typeName, color: "#c3a9d6" },
  { tag: tags.className, color: "#9dbfd8" },
  { tag: tags.propertyName, color: "#b8a5c9" },
  { tag: tags.operator, color: "var(--ink-2)" },
]);

function buildTheme(dark: boolean, fontSize: number): Extension {
  return EditorView.theme(
    {
      "&": {
        height: "100%",
        backgroundColor: "transparent",
        color: "var(--ink)",
      },
      "&.cm-focused": { outline: "none" },
      ".cm-scroller": {
        fontFamily: "var(--font-mono)",
        fontSize: `${fontSize}px`,
        lineHeight: "1.72",
        padding: "26px 0 42vh",
        overflow: "auto",
      },
      ".cm-content": {
        padding: "0 26px 0 14px",
        caretColor: "var(--accent)",
      },
      ".cm-line": { padding: "0 4px" },
      ".cm-gutters": {
        backgroundColor: "transparent",
        color: "var(--ink-3)",
        border: "none",
        fontFamily: "var(--font-mono)",
        fontSize: `${Math.max(10, fontSize - 2.5)}px`,
      },
      ".cm-lineNumbers .cm-gutterElement": {
        padding: "0 10px 0 18px",
        minWidth: "42px",
      },
      ".cm-activeLine": {
        backgroundColor: dark
          ? "rgba(255, 255, 255, 0.026)"
          : "rgba(36, 39, 43, 0.028)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "transparent",
        color: "var(--ink-2)",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: "var(--accent)",
        borderLeftWidth: "2px",
      },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": {
        backgroundColor: "var(--selection) !important",
      },
      ".cm-searchMatch": {
        backgroundColor: "color-mix(in srgb, var(--accent) 20%, transparent)",
        outline: "1px solid color-mix(in srgb, var(--accent) 45%, transparent)",
      },
      ".cm-searchMatch.cm-searchMatch-selected": {
        backgroundColor: "color-mix(in srgb, var(--accent) 36%, transparent)",
      },
      ".cm-selectionMatch": {
        backgroundColor: "color-mix(in srgb, var(--accent) 12%, transparent)",
      },
      ".cm-panels": {
        backgroundColor: "var(--surface-raised)",
        color: "var(--ink)",
        borderColor: "var(--line)",
      },
      ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--line)" },
      ".cm-panel.cm-search": {
        padding: "8px 10px",
        fontFamily: "var(--font-ui)",
        fontSize: "12px",
      },
      ".cm-panel.cm-search input, .cm-panel.cm-search button": {
        fontFamily: "var(--font-ui)",
        fontSize: "12px",
        color: "var(--ink)",
        backgroundColor: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: "4px",
        padding: "3px 6px",
      },
      ".cm-panel.cm-search button": { cursor: "pointer" },
      ".cm-panel.cm-search label": { color: "var(--ink-2)" },
      ".cm-tooltip": {
        backgroundColor: "var(--surface-raised)",
        border: "1px solid var(--line)",
        color: "var(--ink)",
        borderRadius: "6px",
        boxShadow: "var(--shadow-md)",
      },
      ".cm-placeholder": { color: "var(--ink-3)" },
      ".cm-matchingBracket": {
        backgroundColor: "var(--accent-soft)",
        color: "var(--accent-ink)",
      },
    },
    { dark },
  );
}

function wrapSelection(view: EditorView, before: string, after: string): boolean {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);
  view.dispatch({
    changes: { from, to, insert: before + selected + after },
    selection: {
      anchor: from + before.length,
      head: from + before.length + selected.length,
    },
  });
  view.focus();
  return true;
}

function insertLink(view: EditorView): boolean {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);
  if (!selected) {
    const text = "链接文字";
    const insert = `[${text}](https://)`;
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + 1, head: from + 1 + text.length },
    });
  } else {
    const insert = `[${selected}](https://)`;
    view.dispatch({
      changes: { from, to, insert },
      selection: {
        anchor: from + selected.length + 3,
        head: from + selected.length + 11,
      },
    });
  }
  view.focus();
  return true;
}

export function EditorPane({
  tab,
  dark,
  fontSize,
  syncScroll,
  onChange,
  onSave,
  onSaveAs,
}: EditorPaneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const propsRef = useRef({ onChange, onSave, onSaveAs });
  const syncRef = useRef(syncScroll);
  const scrollPositions = useRef(new Map<string, number>());
  const currentId = useRef(tab.id);
  const appearance = useRef(new Compartment()).current;
  const external = useRef(false);
  const extensionsRef = useRef<Extension[]>([]);

  propsRef.current = { onChange, onSave, onSaveAs };
  syncRef.current = syncScroll;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const extensions: Extension[] = [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      drawSelection(),
      dropCursor(),
      rectangularSelection(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      search({ top: true }),
      EditorState.tabSize.of(2),
      EditorView.lineWrapping,
      markdown({
        base: markdownLanguage,
        codeLanguages: languages,
        addKeymap: false,
      }),
      placeholder("从这里开始写…"),
      appearance.of([
        buildTheme(dark, fontSize),
        syntaxHighlighting(dark ? darkHighlight : markdownHighlight),
      ]),
      keymap.of([
        {
          key: "Mod-b",
          run: (view) => wrapSelection(view, "**", "**"),
        },
        {
          key: "Mod-i",
          run: (view) => wrapSelection(view, "*", "*"),
        },
        {
          key: "Mod-e",
          run: (view) => wrapSelection(view, "`", "`"),
        },
        { key: "Mod-k", run: insertLink },
        { key: "Enter", run: insertNewlineContinueMarkup },
        { key: "Backspace", run: deleteMarkupBackward },
        ...searchKeymap,
        ...historyKeymap,
        ...defaultKeymap,
        indentWithTab,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !external.current) {
          propsRef.current.onChange(update.state.doc.toString());
        }
        if (update.selectionSet || update.docChanged) {
          const head = update.state.selection.main.head;
          const line = update.state.doc.lineAt(head);
          cursorChannel.emit({
            line: line.number,
            column: head - line.from + 1,
          });
        }
      }),
    ];

    const state = EditorState.create({ doc: tab.content, extensions });
    const view = new EditorView({ state, parent: host });
    extensionsRef.current = extensions;
    viewRef.current = view;

    const emitCursor = () => {
      const head = view.state.selection.main.head;
      const line = view.state.doc.lineAt(head);
      cursorChannel.emit({ line: line.number, column: head - line.from + 1 });
    };
    emitCursor();
    view.focus();

    let queued = false;
    const onScroll = () => {
      scrollPositions.current.set(currentId.current, view.scrollDOM.scrollTop);
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (syncLocked()) return;
        const block = view.lineBlockAtHeight(view.scrollDOM.scrollTop + 12);
        const line = view.state.doc.lineAt(block.from).number;
        editorScrollChannel.emit(line);
      });
    };
    view.scrollDOM.addEventListener("scroll", onScroll, { passive: true });

    const unsubscribeJump = jumpChannel.subscribe((line) => {
      const safeLine = Math.min(
        Math.max(1, line),
        view.state.doc.lines,
      );
      const pos = view.state.doc.line(safeLine).from;
      lockSync();
      view.dispatch({
        selection: { anchor: pos },
        effects: EditorView.scrollIntoView(pos, { y: "start", yMargin: 18 }),
      });
      view.focus();
    });

    const unsubscribePreview = previewScrollChannel.subscribe((line) => {
      if (!syncRef.current || syncLocked()) return;
      const safeLine = Math.min(
        Math.max(1, line),
        view.state.doc.lines,
      );
      const pos = view.state.doc.line(safeLine).from;
      lockSync();
      view.dispatch({
        effects: EditorView.scrollIntoView(pos, { y: "start", yMargin: 12 }),
      });
    });

    return () => {
      view.scrollDOM.removeEventListener("scroll", onScroll);
      unsubscribeJump();
      unsubscribePreview();
      view.destroy();
      viewRef.current = null;
    };
    // The editor instance is intentionally created once; tab changes are
    // applied below, and theme changes go through the appearance compartment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: appearance.reconfigure([
        buildTheme(dark, fontSize),
        syntaxHighlighting(dark ? darkHighlight : markdownHighlight),
      ]),
    });
  }, [appearance, dark, fontSize]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (tab.id === currentId.current) {
      if (view.state.doc.toString() !== tab.content) {
        external.current = true;
        view.dispatch({
          changes: {
            from: 0,
            to: view.state.doc.length,
            insert: tab.content,
          },
        });
        external.current = false;
      }
      return;
    }

    scrollPositions.current.set(currentId.current, view.scrollDOM.scrollTop);
    currentId.current = tab.id;
    view.setState(
      EditorState.create({
        doc: tab.content,
        extensions: extensionsRef.current,
      }),
    );
    requestAnimationFrame(() => {
      view.scrollDOM.scrollTop =
        scrollPositions.current.get(tab.id) ?? tab.scrollTop;
      view.focus();
      const head = view.state.selection.main.head;
      const line = view.state.doc.lineAt(head);
      cursorChannel.emit({
        line: line.number,
        column: head - line.from + 1,
      });
      editorScrollChannel.emit(line.number);
    });
  }, [tab.id, tab.content, tab.scrollTop]);

  return <div className="editor-host" ref={hostRef} />;
}
