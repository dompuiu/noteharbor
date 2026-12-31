import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import editorUiApp from "../../../../scripts/editor-ui-app.js";
import smallBuild from "./small-build.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const packageDirectory = path.resolve(__dirname, "..");
const small = smallBuild.extractSmallOption(process.argv.slice(2));
const uiApp = editorUiApp.resolveUiApp({ arguments_: small.arguments_ });
const [command, ...commandArguments] = uiApp.rest;
if (command === undefined) {
  throw new Error("Usage: node ./scripts/run-tauri.mjs <dev|build> [args]");
}
const reactArguments =
  uiApp.name === "react"
    ? [
        "--config",
        path.resolve(__dirname, "../src-tauri/tauri.react.conf.json"),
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
  [command, ...reactArguments, ...commandArguments],
  {
    cwd: packageDirectory,
    env: {
      ...process.env,
      NOTE_HARBOR_UI: uiApp.name,
      ...(small.small ? smallBuild.SMALL_BUILD_ENV : {}),
    },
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
