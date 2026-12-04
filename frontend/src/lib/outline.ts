import type { OutlineItem } from "./types";

/** Turn heading text into a stable, readable fragment id. */
export function slugify(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function uniqueId(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let index = 2;
  while (used.has(`${base}-${index}`)) index += 1;
  const id = `${base}-${index}`;
  used.add(id);
  return id;
}

/**
 * Extract an outline without a full Markdown parse. Fenced code blocks and a
 * leading YAML front matter block are skipped so their `#` lines do not become
 * phantom headings.
 */
export function extractOutline(source: string): OutlineItem[] {
  const lines = source.split(/\r?\n/);
  const items: OutlineItem[] = [];
  const used = new Set<string>();
  let fence: string | null = null;
  let inFrontMatter = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (i === 0 && line.trim() === "---") {
      inFrontMatter = true;
      continue;
    }
    if (inFrontMatter) {
      if (line.trim() === "---" || line.trim() === "...") {
        inFrontMatter = false;
      }
      continue;
    }

    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!fence) {
        fence = marker;
      } else if (fence === marker) {
        fence = null;
      }
      continue;
    }
    if (fence) continue;

    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!heading) continue;

    const level = heading[1].length;
    const raw = heading[2];
    const text = raw
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[`*_~]/g, "")
      .trim();
    if (!text) continue;
    const id = uniqueId(slugify(text) || `section-${i + 1}`, used);
    items.push({
      level,
      text,
      line: i + 1,
      id,
    });
  }

  return items;
}

/** Index of the heading that contains a given editor line. */
export function activeOutlineIndex(
  outline: OutlineItem[],
  line: number,
): number {
  let current = -1;
  for (let i = 0; i < outline.length; i += 1) {
    if (outline[i].line <= line) current = i;
    else break;
  }
  return current;
}
