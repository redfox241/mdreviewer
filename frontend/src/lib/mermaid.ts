type MermaidAPI = {
  initialize: (config: Record<string, unknown>) => void;
  render: (id: string, text: string) => Promise<{ svg: string }>;
};

let mermaidPromise: Promise<MermaidAPI> | null = null;
let configuredTheme: string | null = null;
let sequence = 0;
const cache = new Map<string, string>();

async function loadMermaid(): Promise<MermaidAPI> {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then(
      (module) => module.default as unknown as MermaidAPI,
    );
  }
  return mermaidPromise;
}

function configFor(isDark: boolean): Record<string, unknown> {
  const light = {
    background: "#FBFAF7",
    primaryColor: "#E8EEE7",
    primaryTextColor: "#24272B",
    primaryBorderColor: "#A9BBA9",
    secondaryColor: "#F3F1EA",
    tertiaryColor: "#FFFFFF",
    mainBkg: "#EEF2EA",
    nodeBorder: "#9BAF9D",
    clusterBkg: "#F4F6F1",
    clusterBorder: "#C9D3C7",
    lineColor: "#6E756C",
    textColor: "#353A36",
    titleColor: "#24272B",
    edgeLabelBackground: "#FBFAF7",
    noteBkgColor: "#F6EEDB",
    noteTextColor: "#4A4234",
    noteBorderColor: "#D9C79F",
  };
  const darkVars = {
    background: "#191C20",
    primaryColor: "#26332B",
    primaryTextColor: "#E7E4DC",
    primaryBorderColor: "#6C8574",
    secondaryColor: "#23272B",
    tertiaryColor: "#1F2328",
    mainBkg: "#243029",
    nodeBorder: "#5C7463",
    clusterBkg: "#1F2422",
    clusterBorder: "#38473D",
    lineColor: "#849287",
    textColor: "#D9D6CE",
    titleColor: "#E7E4DC",
    edgeLabelBackground: "#191C20",
    noteBkgColor: "#3B3323",
    noteTextColor: "#E8DFC9",
    noteBorderColor: "#685B3D",
  };
  return {
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    darkMode: isDark,
    fontFamily:
      '"IBM Plex Sans Variable", "PingFang SC", "Noto Sans SC", sans-serif',
    themeVariables: isDark ? darkVars : light,
    flowchart: { curve: "basis", padding: 14, htmlLabels: true },
    sequence: { useMaxWidth: true, mirrorActors: false },
  };
}

async function ensureTheme(isDark: boolean) {
  const key = isDark ? "dark" : "light";
  if (configuredTheme === key) return;
  const mermaid = await loadMermaid();
  mermaid.initialize(configFor(isDark));
  configuredTheme = key;
}

export async function renderMermaidSVG(
  source: string,
  dark: boolean,
): Promise<string> {
  const trimmed = source.trim();
  if (!trimmed) throw new Error("empty diagram");
  const key = `${dark ? "d" : "l"}:${trimmed}`;
  const cached = cache.get(key);
  if (cached) return cached;

  await ensureTheme(dark);
  const mermaid = await loadMermaid();
  sequence += 1;
  const { svg } = await mermaid.render(`mdreviewer-mmd-${sequence}`, trimmed);
  cache.set(key, svg);
  if (cache.size > 60) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  return svg;
}

/**
 * Replace diagram placeholders in a rendered preview with their SVG. Failures
 * stay inside the document so one broken diagram never blocks the rest.
 */
export async function hydrateMermaid(
  container: ParentNode,
  dark: boolean,
): Promise<void> {
  const blocks = Array.from(
    container.querySelectorAll<HTMLElement>(".diagram[data-mermaid]"),
  );
  for (const block of blocks) {
    const raw = block.getAttribute("data-mermaid");
    if (!raw) continue;
    try {
      const svg = await renderMermaidSVG(decodeURIComponent(raw), dark);
      block.innerHTML = svg;
      block.classList.add("is-rendered");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      block.innerHTML = `<div class="diagram-error"><strong>图表没有画出来</strong><pre>${escape(
        message,
      )}</pre></div>`;
      block.classList.add("is-error");
    }
  }
}

export function replaceDiagramsWithSVG(html: string, dark: boolean): Promise<string> {
  const template = document.createElement("template");
  template.innerHTML = html;
  return hydrateMermaid(template.content, dark).then(
    () => template.innerHTML,
  );
}

function escape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
