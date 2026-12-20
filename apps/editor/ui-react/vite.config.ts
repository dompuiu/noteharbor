import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const { version: appVersion } = JSON.parse(
    readFileSync(new URL("package.json", import.meta.url), "utf8"),
  ) as { version: string },
  DEFAULT_API_PORT = 3002,
  apiPort =
    process.env.NOTE_HARBOR_API_PORT || process.env.PORT || DEFAULT_API_PORT;

export default defineConfig({
  build: {
    // Tauri serves dist from disk, so splitting node_modules into separate
    // Chunks only silences the >500 kB warning and improves caching. Vite
    // Injects all chunks into index.html automatically; no lazy() or
    // Suspense changes, so runtime behavior is identical.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              priority: 20,
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
            {
              name: "router",
              priority: 15,
              test: /node_modules[\\/]react-router/,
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
      // Test files exercise the app; they are not measured as app code.
      exclude: ["src/**/*.test.{ts,tsx}"],
      include: ["src/**/*.{ts,tsx}"],
      provider: "v8",
      reporter: ["json-summary"],
      reportsDirectory: fileURLToPath(
        new URL("../../../target/ui-coverage", import.meta.url),
      ),
    },
    environment: "jsdom",
    pool: "vmThreads",
    setupFiles: "./src/test/setup.ts",
  },
});
