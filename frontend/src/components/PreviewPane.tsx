import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
} from "react";
import {
  editorScrollChannel,
  jumpChannel,
  lockSync,
  previewScrollChannel,
  syncLocked,
} from "../lib/bus";
import { fontStacks } from "../lib/fonts";
import { renderMarkdown } from "../lib/markdown";
import { hydrateMermaid } from "../lib/mermaid";
import type { Preferences } from "../lib/types";

interface PreviewPaneProps {
  content: string;
  docDir: string;
  prefs: Preferences;
  dark: boolean;
  syncScroll: boolean;
  onOpenLink: (href: string) => void;
}

export function PreviewPane({
  content,
  docDir,
  prefs,
  dark,
  syncScroll,
  onOpenLink,
}: PreviewPaneProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const syncRef = useRef(syncScroll);
  syncRef.current = syncScroll;

  const deferred = useDeferredValue(content);
  const rendered = useMemo(
    () => renderMarkdown(deferred, { docDir }),
    [deferred, docDir],
  );

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    article.innerHTML = rendered.html;
    void hydrateMermaid(article, dark);
  }, [rendered.html, dark]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const lineAtTop = (): number => {
      const article = articleRef.current;
      if (!article) return 1;
      const scrollerTop = scroller.getBoundingClientRect().top;
      const probe = scrollerTop + 28;
      let line = 1;
      const elements = article.querySelectorAll<HTMLElement>("[data-line]");
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= probe) {
          const value = Number(el.getAttribute("data-line"));
          if (Number.isFinite(value)) line = value;
        } else {
          break;
        }
      }
      return line;
    };

    const scrollToLine = (line: number) => {
      const article = articleRef.current;
      if (!article) return;
      const elements = article.querySelectorAll<HTMLElement>("[data-line]");
      let best: HTMLElement | null = null;
      let bestLine = -1;
      for (const el of elements) {
        const value = Number(el.getAttribute("data-line"));
        if (!Number.isFinite(value)) continue;
        if (value <= line + 1 && value >= bestLine) {
          best = el;
          bestLine = value;
        }
      }
      if (!best) return;
      const scrollerTop = scroller.getBoundingClientRect().top;
      const top =
        best.getBoundingClientRect().top -
        scrollerTop +
        scroller.scrollTop -
        18;
      lockSync();
      scroller.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    };

    let queued = false;
    const lastEmitted = { line: 0 };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!syncRef.current || syncLocked()) return;
        const line = lineAtTop();
        if (line !== lastEmitted.line) {
          lastEmitted.line = line;
          previewScrollChannel.emit(line);
        }
      });
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });

    const unsubscribeEditor = editorScrollChannel.subscribe((line) => {
      if (!syncRef.current || syncLocked()) return;
      scrollToLine(line);
    });

    const unsubscribeJump = jumpChannel.subscribe((line) => {
      scrollToLine(line);
    });

    return () => {
      scroller.removeEventListener("scroll", onScroll);
      unsubscribeEditor();
      unsubscribeJump();
    };
  }, []);

  const onArticleClick = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const copyButton = target.closest<HTMLButtonElement>("[data-copy]");
    if (copyButton) {
      const figure = copyButton.closest(".code-block");
      const code = figure?.querySelector("code");
      if (!code) return;
      event.preventDefault();
      void navigator.clipboard
        .writeText(code.textContent ?? "")
        .then(() => {
          copyButton.textContent = "已复制";
          setTimeout(() => {
            copyButton.textContent = "复制";
          }, 1400);
        })
        .catch(() => {
          copyButton.textContent = "复制失败";
        });
      return;
    }

    const anchor = target.closest<HTMLAnchorElement>("a");
    if (anchor) {
      const href = anchor.getAttribute("href");
      if (href) {
        event.preventDefault();
        onOpenLink(href);
      }
    }
  };

  const style = {
    "--prose-font": fontStacks[prefs.previewFont],
    "--prose-size": `${prefs.fontSize}px`,
    "--prose-leading": String(prefs.lineHeight),
    "--prose-measure": `${prefs.measure}ch`,
  } as CSSProperties;

  return (
    <div className="preview-pane">
      <div className="preview-scroll" ref={scrollerRef}>
        <div className="preview-paper">
          <span className="crop crop-tl" aria-hidden="true" />
          <span className="crop crop-tr" aria-hidden="true" />
          <span className="crop crop-bl" aria-hidden="true" />
          <span className="crop crop-br" aria-hidden="true" />
          {deferred.trim() ? (
            <article
              ref={articleRef}
              className="prose"
              style={style}
              onClick={onArticleClick}
            />
          ) : (
            <div className="preview-empty">
              <span className="preview-empty-rule" aria-hidden="true" />
              <p>这一页还是空的。</p>
              <p className="preview-empty-hint">
                在左侧写下的内容会在这里排版。
              </p>
            </div>
          )}
        </div>
        <div className="preview-tail" aria-hidden="true" />
      </div>
    </div>
  );
}
