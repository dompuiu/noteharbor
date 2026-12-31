import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import solid from "@solidjs/vite-plugin";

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
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  optimizeDeps: {
    // Prebundle the Solid entry points that @solidjs/router's raw .jsx files
    // Import. Vite then reuses the bundled Solid runtime chunks instead of
    // Loading duplicate dev files with inline sourcemaps.
    include: ["@solidjs/web/server-functions", "solid-js/internal"],
  },
  plugins: [
    // Performance tracks add dev overhead; opt in for reactive tracing.
    solid({ performanceTracks: process.env.SOLID_PERF_TRACKS === "1" }),
  ],
  server: {
    port: 5174,
    proxy: {
      "/api": `http://localhost:${apiPort}`,
    },
  },
  test: {
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      provider: "v8",
      reporter: ["json-summary"],
      reportsDirectory: fileURLToPath(
        new URL("../../../target/ui-solid-coverage", import.meta.url),
      ),
    },
    environment: "jsdom",
    pool: "vmThreads",
    reporters: ["dot"],
    setupFiles: "./tests/support/setup.ts",
  },
});
