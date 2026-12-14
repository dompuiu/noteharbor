#!/usr/bin/env node
// Stop before cargo when Linux is missing the packages the Tauri crate needs.
//
// `cargo clippy --workspace` and `cargo test --workspace` compile
// editor_desktop_tauri. Its GTK, WebKit, and DBus dependencies build through
// pkg-config, and without the development packages the first error is a wall
// of output from a dependency build script. This check names the packages to
// install instead. The server crate builds on Linux without them.
import { spawnSync } from "node:child_process";

const MODULES = ["webkit2gtk-4.1", "gtk+-3.0", "dbus-1"];
const PACKAGES = [
  "pkg-config",
  "libwebkit2gtk-4.1-dev",
  "libgtk-3-dev",
  "libdbus-1-dev",
  "build-essential",
];

if (process.platform !== "linux") process.exit(0);

function pkgConfig(...args) {
  return spawnSync("pkg-config", args, { stdio: "ignore" });
}

const hasPkgConfig = pkgConfig("--version").error === undefined;
const modules = hasPkgConfig
  ? MODULES.filter((module) => pkgConfig("--exists", module).status !== 0)
  : [];

if (hasPkgConfig && modules.length === 0) process.exit(0);

console.error(
  "Rust gate: the Tauri crate's Linux build dependencies are missing.",
);
if (hasPkgConfig) {
  console.error(`  Missing pkg-config modules: ${modules.join(", ")}`);
} else {
  console.error("  pkg-config: not found");
}
console.error("  Install them with:");
console.error(`    sudo apt install ${PACKAGES.join(" ")}`);
console.error(
  "  The server crate alone builds without them: cargo clippy -p editor_server_rust",
);
process.exit(1);
