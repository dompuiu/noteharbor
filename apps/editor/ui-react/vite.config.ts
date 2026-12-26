import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";

import packageJson from "./package.json" with { type: "json" };

const { version: appVersion } = packageJson,
  DEFAULT_API_PORT = 3002,
  resolveApiPort = function resolveApiPort(
    noteHarborPort: string | undefined,
    port: string | undefined,
  ): string | number {
    if (noteHarborPort !== undefined && noteHarborPort.length > 0) {
      return noteHarborPort;
    }
    if (port !== undefined && port.length > 0) {
      return port;
    }
    return DEFAULT_API_PORT;
  },
  apiPort = resolveApiPort(process.env.NOTE_HARBOR_API_PORT, process.env.PORT);

export default defineConfig({
  build: {
    // Tauri serves dist from disk, so splitting node_modules and app features
    // Into separate chunks only silences the >500 kB warning and improves
    // Caching. Vite injects all chunks into index.html automatically; no
    // Lazy() or Suspense changes, so runtime behavior is identical.
    rolldownOptions: {
      // React Compiler consumes module-level "use no memo" before bundling.
      // Dropping the directive afterward is harmless, so silence the
      // Per-file warning about it.
      checks: { moduleLevelDirective: false },
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              priority: 20,
              test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
            },
            {
              name: "router",
              priority: 15,
              test: /node_modules[\\/]react-router/,
            },
            {
              name: "showcase-picker",
              priority: 14,
              test: /src[\\/](?:components|lib)[\\/](?:showcase-add|showcase-ghost|showcase-note-picker|showcase-sibling|showcase-spring|showcase-tray|use-showcase-picker|use-showcase-sibling)/,
            },
            {
              name: "showcase",
              priority: 13,
              test: /src[\\/](?:components|lib)[\\/](?:showcase|use-showcase|slideshow|slide-)/,
            },
            {
              name: "table",
              priority: 12,
              test: /src[\\/](?:components|lib)[\\/](?:all-notes|bulk-|column-picker|move-notes|note-row|note-rows|note-runs|notes-table|position-picker|table-|tag-|tags-|use-all-notes|use-notes-table|use-table)/,
            },
            {
              name: "vendor",
              priority: 10,
              test: /node_modules[\\/]/,
            },
          ],
        },
      },
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [react({ compiler: true })],
  server: {
    port: 5173,
    proxy: {
      "/api": `http://localhost:${apiPort}`,
    },
  },
  test: {
    coverage: {
      // Only app source under src is measured; tests live under tests.
      include: ["src/**/*.{ts,tsx}"],
      provider: "v8",
      reporter: ["json-summary"],
      reportsDirectory: fileURLToPath(
        new URL("../../../target/ui-coverage", import.meta.url),
      ),
    },
    environment: "jsdom",
    pool: "vmThreads",
    setupFiles: "./tests/support/setup.ts",
  },
});
