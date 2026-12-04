import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource-variable/literata";
import "@fontsource-variable/jetbrains-mono";
import "katex/dist/katex.min.css";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/preview.css";
import { App } from "./App";

const platform = navigator.userAgent.includes("Mac") ? "mac" : "other";
document.documentElement.dataset.platform = platform;

// Resolve the saved theme before the first paint to avoid a flash of paper.
try {
  const raw = localStorage.getItem("mdreviewer.theme");
  const theme = raw === "light" || raw === "dark" ? raw : null;
  const dark =
    theme === "dark" ||
    (theme === null &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
} catch {
  document.documentElement.dataset.theme = "light";
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
