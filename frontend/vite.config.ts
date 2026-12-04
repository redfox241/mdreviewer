import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 4000,
  },
  server: {
    port: 5199,
    strictPort: true,
  },
  test: {
    environment: "jsdom",
  },
});
