import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    reporters: ["dot"],
    setupFiles: ["./scripts/tests/vitest-setup.js"],
  },
});
