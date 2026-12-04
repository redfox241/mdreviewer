const remotePattern = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

export function isRemote(src: string): boolean {
  return remotePattern.test(src);
}

export function isAnchor(href: string): boolean {
  return href.startsWith("#");
}

/** Join a Markdown-relative path onto an absolute document directory. */
export function resolvePath(dir: string, relative: string): string {
  if (isRemote(relative)) return relative;
  const decoded = safeDecode(relative);
  const baseParts = dir.replace(/\\/g, "/").split("/").filter(Boolean);
  let parts: string[];
  if (decoded.startsWith("/") || /^[a-zA-Z]:\//.test(decoded)) {
    parts = decoded.replace(/\\/g, "/").split("/").filter(Boolean);
    return decoded.startsWith("/") ? "/" + parts.join("/") : parts.join("/");
  }
  parts = [...baseParts, ...decoded.replace(/\\/g, "/").split("/")];
  if (/^[a-zA-Z]:$/.test(baseParts[0] ?? "")) {
    const drive = baseParts[0];
    const rest = normalizeParts(parts.slice(1));
    return `${drive}/${rest}`;
  }
  return "/" + normalizeParts(parts).join("/");
}

function normalizeParts(parts: string[]): string[] {
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      out.pop();
      continue;
    }
    out.push(part);
  }
  return out;
}

export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function baseName(path: string): string {
  const clean = path.replace(/[?#].*$/, "");
  const parts = clean.replace(/\\/g, "/").split("/").filter(Boolean);
  return parts[parts.length - 1] ?? clean;
}

export function stripExtension(name: string): string {
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(0, index) : name;
}

export function isMarkdownPath(path: string): boolean {
  return /\.(md|markdown|mdx|mdown|mkd|txt)$/i.test(path.split(/[?#]/)[0] ?? "");
}

export function dirName(path: string): string {
  const clean = path.replace(/\\/g, "/");
  const index = clean.lastIndexOf("/");
  if (index <= 0) return "/";
  return clean.slice(0, index);
}
