import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import editorUiApp from "../../../../scripts/editor-ui-app.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const packageDirectory = path.resolve(__dirname, "..");
const uiApp = editorUiApp.resolveUiApp({ arguments_: process.argv.slice(2) });
const [command, ...commandArguments] = uiApp.rest;
if (command === undefined) {
  throw new Error("Usage: node ./scripts/run-tauri.mjs <dev|build> [args]");
}
const solidArguments =
  uiApp.name === "solid"
    ? [
        "--config",
        path.resolve(__dirname, "../src-tauri/tauri.solid.conf.json"),
      ]
    : [];
const tauriBinary = path.resolve(
  packageDirectory,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "tauri.cmd" : "tauri",
);
const result = spawnSync(
  tauriBinary,
  [command, ...solidArguments, ...commandArguments],
  {
    cwd: packageDirectory,
    env: { ...process.env, NOTE_HARBOR_UI: uiApp.name },
    shell: process.platform === "win32",
    stdio: "inherit",
  },
);

if (result.error) {
  throw result.error;
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
