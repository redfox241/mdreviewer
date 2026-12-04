export const isMac =
  typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent);

/** Meta on macOS, Ctrl elsewhere. */
export const modKey = isMac ? "⌘" : "Ctrl";

export function shortcut(keys: string): string {
  return isMac ? keys.replace(/Mod/g, "⌘").replace(/Shift/g, "⇧") : keys.replace(/Mod/g, "Ctrl+").replace(/Shift/g, "Shift+").replace(/\+$/, "");
}
