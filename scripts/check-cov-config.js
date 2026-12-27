// Configuration and types for Rust editor coverage floors and exemptions.
import { fileURLToPath, pathToFileURL } from "node:url";
import cargoCache from "./cargo-cache.js";
import { createHash } from "node:crypto";
import nodePath from "node:path";

/** @typedef {{ readonly count: number, readonly covered: number }} LineCounts */
/** @typedef {{ readonly filename: string, readonly summary: { readonly lines: LineCounts } }} CoverageFile */
/** @typedef {{ readonly name: string, readonly count: number, readonly covered: number, readonly floor: number, readonly percent: number, readonly baseline: number | undefined }} CoverageRow */
/** @typedef {{ readonly suffix: string, readonly reason: string }} Exemption */
/** @typedef {{ readonly filename: string, readonly count: number, readonly covered: number, readonly percent: number }} FileFailure */
/** @typedef {{ readonly floor: number, readonly name: string, readonly path: string }} CoverageModule */
/** @typedef {{ readonly drop: number, readonly floorOk: boolean, readonly ratchetOk: boolean, readonly row: CoverageRow }} RowOutcome */
/** @typedef {{ readonly at: string, readonly key: string, readonly rows: Readonly<Record<string, number>> }} CoverageStamp */
/** @typedef {{ readonly count: number, readonly covered: number, readonly filename: string, readonly sourceLines: number }} ModuleFile */
/** @typedef {{ readonly name: string, readonly count: number, readonly covered: number, readonly floor: number }} CoverageRowInput */

const { resolveTargetDirectory } = cargoCache,
  { join } = nodePath,
  PACKAGE = "editor_server_rust",
  OVERALL_FLOOR = 95,
  MODULES = /** @type {readonly CoverageModule[]} */ ([
    { floor: 95, name: "archive", path: "/src/archive/" },
    { floor: 95, name: "scrape", path: "/src/scrape/" },
    { floor: 95, name: "images", path: "/src/images" },
  ]),
  PER_FILE_MIN_LINES = 100,
  PER_FILE_FLOOR = 90,
  RATCHET_TOLERANCE = 0.5,
  ROOT = fileURLToPath(new URL("..", import.meta.url)),
  BASELINE_PATH = new URL("coverage-baseline.json", import.meta.url),
  STAMP_PATH = pathToFileURL(join(ROOT, "target", "coverage-stamp.json")),
  PERCENT_SCALE = 100,
  DECIMAL_ROUNDING_SCALE = 10,
  RATCHET_EPSILON = 1e-9,
  METRIC_NAME_WIDTH = 10,
  METRIC_PERCENT_WIDTH = 5,
  // `cargo-llvm-cov` deletes and merges every profraw under one target dir, so two
  // Worktrees running coverage from a shared dir corrupt each other's profiles.
  // Give each worktree its own instrumented dir under the cache; the plain gate
  // Build still shares dependency artifacts.
  WORKTREE_KEY_LENGTH = 12,
  WORKTREE_KEY = createHash("sha256")
    .update(ROOT)
    .digest("hex")
    .slice(0, WORKTREE_KEY_LENGTH),
  COVERAGE_TARGET_PATH = join(
    resolveTargetDirectory(),
    "coverage",
    WORKTREE_KEY,
  ),
  LLVM_TARGET_PATH = join(COVERAGE_TARGET_PATH, "llvm-cov-target"),
  KEY_PATHS = [
    "apps/editor/server-rust/**/*.rs",
    "apps/editor/server-rust/Cargo.toml",
    "Cargo.toml",
    "Cargo.lock",
    "rust-toolchain",
    "rust-toolchain.toml",
  ],
  // Files that cannot be measured by this suite, with the reason each one is
  // Left out of the aggregate and the per-file rule.
  EXEMPTIONS = /** @type {readonly Exemption[]} */ ([
    {
      reason:
        "attaches to a live Chrome over CDP via chromiumoxide; there is no unit harness for the browser session",
      suffix: "/src/scrape/browser.rs",
    },
    {
      reason: "binary wiring only; it starts the server and holds no logic",
      suffix: "/src/main.rs",
    },
  ]),
  moduleExports = {
    BASELINE_PATH,
    COVERAGE_TARGET_PATH,
    DECIMAL_ROUNDING_SCALE,
    EXEMPTIONS,
    KEY_PATHS,
    LLVM_TARGET_PATH,
    METRIC_NAME_WIDTH,
    METRIC_PERCENT_WIDTH,
    MODULES,
    OVERALL_FLOOR,
    PACKAGE,
    PERCENT_SCALE,
    PER_FILE_FLOOR,
    PER_FILE_MIN_LINES,
    RATCHET_EPSILON,
    RATCHET_TOLERANCE,
    ROOT,
    STAMP_PATH,
  };

export default moduleExports;
