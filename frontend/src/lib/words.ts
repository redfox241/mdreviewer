const cjkPattern =
  /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g;

export function countWords(text: string): number {
  if (!text.trim()) return 0;
  const withoutCode = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~\-|]/g, " ");
  const cjk = withoutCode.match(cjkPattern)?.length ?? 0;
  const latin = withoutCode
    .replace(cjkPattern, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return cjk + latin;
}

export function countCharacters(text: string): number {
  return Array.from(text).length;
}

export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 350));
}

export function formatCount(value: number): string {
  return value.toLocaleString("zh-CN");
}
