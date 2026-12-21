#!/usr/bin/env node
// Prepare the native inputs the workspace Rust gate needs.
//
// On Linux, `cargo clippy --workspace` and `cargo test --workspace` compile
// `editor_desktop_tauri`. Its GTK, WebKit, and DBus dependencies build through
// `pkg-config`, and without the development packages the first error is a wall
// Of output from a dependency build script. Check the modules first and name
// The apt packages to install.
//
// The Tauri build script also copies bundle.resources, which points at the
// Gitignored apps/editor/ui-react/dist. That directory only exists after a UI
// Build, so create a placeholder when it is missing. The Rust gate must not
// Need the UI toolchain, and a real UI build replaces the placeholder.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import nodePath from "node:path";
import { spawnSync } from "node:child_process";

const functions = {
    checkLinuxDependencies: function checkLinuxDependencies() {
      if (process.platform !== "linux") {
        return;
      }

      const hasPackageConfig = packageConfig("--version").error === undefined,
        modules = missingModules(hasPackageConfig);

      if (hasPackageConfig && modules.length === 0) {
        return;
      }

      reportLinuxDependencies(hasPackageConfig, modules);
    },
    ensureWebDistribution: function ensureWebDistribution() {
      mkdirSync(WEB_DIST, { recursive: true });
      const index = join(WEB_DIST, "index.html");
      if (existsSync(index)) {
        return;
      }
      writeFileSync(
        index,
        "<!doctype html>\n<title>Note Harbor</title>\n" +
          "<p>Build the UI: pnpm --filter editor_ui_react build</p>\n",
      );
      console.error(
        "Rust gate: created a placeholder apps/editor/ui-react/dist for tauri-build.",
      );
    },
    /**
    @param {boolean} hasPackageConfig
    @returns {string[]}
    */
    missingModules: function missingModules(hasPackageConfig) {
      if (!hasPackageConfig) {
        return [];
      }
      return MODULES.filter(
        (module) => packageConfig("--exists", module).status !== 0,
      );
    },
    /** @param {...string} arguments_ */
    packageConfig: function packageConfig(...arguments_) {
      return spawnSync("pkg-config", arguments_, { stdio: "ignore" });
    },
    /**
    @param {boolean} hasPackageConfig
    @param {string[]} modules
    @returns {void}
    */
    reportLinuxDependencies: function reportLinuxDependencies(
      hasPackageConfig,
      modules,
    ) {
      console.error(
        "Rust gate: the Tauri crate's Linux build dependencies are missing.",
      );
      if (hasPackageConfig) {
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
    },
  },
  {
    checkLinuxDependencies,
    ensureWebDistribution,
    missingModules,
    packageConfig,
    reportLinuxDependencies,
  } = functions,
  { join } = nodePath,
  ROOT = fileURLToPath(new URL("..", import.meta.url)),
  WEB_DIST = join(ROOT, "apps/editor/ui-react/dist"),
  MODULES = ["webkit2gtk-4.1", "gtk+-3.0", "dbus-1"],
  PACKAGES = [
    "pkg-config",
    "libwebkit2gtk-4.1-dev",
    "libgtk-3-dev",
    "libdbus-1-dev",
    "build-essential",
  ];

checkLinuxDependencies();
ensureWebDistribution();
