#!/usr/bin/env node
// Line coverage for the Rust editor server.
//
// Instrumented builds need their own target dir, so coverage never runs from
// The pre-commit hook. Run it before handing off Rust changes:
//
//   $ pnpm test:editor:rust:cov        run the suite, check floors and the baseline
//   $ pnpm test:editor:rust:cov:status is the last green run still valid for this tree?
//   $ pnpm clean:editor:rust:cov       drop this worktree's coverage target and the stamp
//
// The overall floor catches broad regressions. The modules below take
// Untrusted input, so each one carries its own floor: a high global number
// Must not hide a drop there. Files over PER_FILE_MIN_LINES need their own
// Floor too, so a large file cannot ride the aggregate.
//
// Floors are the backstop. A green run also records each row in
// `coverage-baseline.json`, and a later run fails when a row falls more than
// RATCHET_TOLERANCE points below its recorded value. The baseline only
// Moves up. To pin a row lower on purpose, edit `coverage-baseline.json` in the
// Same commit that drops the row and say why in the commit message.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import cargoCache from "./cargo-cache.js";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import nodePath from "node:path";

/** @typedef {{ count: number, covered: number }} LineCounts */
/** @typedef {{ filename: string, summary: { lines: LineCounts } }} CoverageFile */
/** @typedef {{ name: string, count: number, covered: number, floor: number, percent: number, baseline: number | undefined }} CoverageRow */
/** @typedef {{ suffix: string, reason: string }} Exemption */
/** @typedef {{ filename: string, count: number, covered: number, percent: number }} FileFailure */

const functions = {
    /**
    @param {CoverageRow} row
    @returns {string}
    */
    baselineChangeLabel: function baselineChangeLabel(row) {
      if (row.baseline === undefined) {
        return `${row.name} ${round1(row.percent).toFixed(1)}%`;
      }
      return (
        `${row.name} ${row.baseline.toFixed(1)}% -> ` +
        `${round1(row.percent).toFixed(1)}%`
      );
    },
    /**
    @param {CoverageRow} row
    @returns {string}
    */
    baselineLabel: function baselineLabel(row) {
      if (row.baseline === undefined) {
        return "no baseline";
      }
      const change = round1(row.percent - row.baseline);
      let sign = "";
      if (change > 0) {
        sign = "+";
      }
      return `baseline ${row.baseline.toFixed(1)}%  (${sign}${change.toFixed(1)} vs baseline)`;
    },
    /**
    @param {Record<string, number>} baseline
    @param {string} name
    @returns {number | undefined}
    */
    baselineValue: function baselineValue(baseline, name) {
      const value = baseline[name];
      if (typeof value === "number") {
        return value;
      }
      return;
    },
    /**
    @param {CoverageFile[]} files
    @param {Record<string, number>} baseline
    @returns {CoverageRow[]}
    */
    buildRows: function buildRows(files, baseline) {
      const rows = [
        { name: "overall", ...sumLines(files), floor: OVERALL_FLOOR },
        ...MODULES.map(({ name, path, floor }) => {
          const returnValue = {
            name,
            ...sumLines(files, path),
            floor,
          };
          return returnValue;
        }),
      ];
      return rows.map((row) => coverageRow(row, baseline));
    },
    /**
    @param {string[]} arguments_
    @param {import("node:child_process").StdioOptions} [stdio]
    @returns {string}
    */
    cargo: function cargo(arguments_, stdio = ["inherit", "pipe", "inherit"]) {
      return execFileSync("cargo", arguments_, {
        encoding: "utf8",
        env: coverageEnvironment(),
        stdio,
      });
    },
    clean: function clean() {
      rmSync(STAMP_PATH, { force: true });
      // `llvm-cov clean --workspace` keeps the dependency artifacts, so drop the
      // Whole instrumented target to reclaim the space. This worktree's dir only:
      // Other worktrees have their own.
      cargo(
        ["llvm-cov", "clean", "--workspace"],
        ["inherit", "inherit", "inherit"],
      );
      rmSync(COVERAGE_TARGET_PATH, { force: true, recursive: true });
      console.log("Coverage artifacts and stamp removed.");
    },
    /**
    @param {string} [targetDirectory]
    @returns {NodeJS.ProcessEnv}
    */
    coverageEnvironment: function coverageEnvironment(
      targetDirectory = COVERAGE_TARGET_PATH,
    ) {
      const environment = cargoEnvironment(process.env, targetDirectory);
      // An exported `cargo-llvm-cov` target dir would send artifacts outside the one
      // This script cleans and reads.
      delete environment.CARGO_LLVM_COV_TARGET_DIR;
      return environment;
    },
    /**
    @param {string} reportJson
    @returns {CoverageFile[]}
    */
    coverageFiles: function coverageFiles(reportJson) {
      /** @type {{ data: Array<{ files: CoverageFile[] }> }} */
      const parsed = JSON.parse(reportJson);
      // Integration tests under tests/ stay outside the measured source tree.
      return parsed.data[0].files.filter((file) =>
        normalizePath(file.filename).includes("/server-rust/src/"),
      );
    },
    /**
    @param {{ name: string, count: number, covered: number, floor: number }} row
    @param {Record<string, number>} baseline
    @returns {CoverageRow}
    */
    coverageRow: function coverageRow(row, baseline) {
      return {
        ...row,
        baseline: baselineValue(baseline, row.name),
        percent: linePercent(row),
      };
    },
    /**
    @param {CoverageRow[]} rows
    @returns {{ at: string, key: string, rows: Record<string, number> }}
    */
    createStamp: function createStamp(rows) {
      const now = new Date(),
        timestamp = now.toISOString();

      return {
        at: timestamp,
        key: treeKey(),
        rows: Object.fromEntries(
          rows.map((row) => [row.name, round1(row.percent)]),
        ),
      };
    },
    /**
    @param {Array<{ drop: number, floorOk: boolean, ratchetOk: boolean, row: CoverageRow }>} outcomes
    @returns {number}
    */
    failedRowCount: function failedRowCount(outcomes) {
      return outcomes.filter(({ floorOk, ratchetOk }) => !floorOk || !ratchetOk)
        .length;
    },
    /**
    @param {CoverageFile} file
    @returns {number}
    */
    fileLineCount: function fileLineCount(file) {
      try {
        return readFileSync(file.filename, "utf8").split(/\r?\n/).length;
      } catch {
        return file.summary.lines.count;
      }
    },
    /**
    @param {CoverageFile} file
    @param {string} suffix
    @returns {boolean}
    */
    hasSuffix: function hasSuffix(file, suffix) {
      return normalizePath(file.filename).endsWith(suffix);
    },
    /**
    @param {CoverageFile} file
    @returns {boolean}
    */
    isExempt: function isExempt(file) {
      return EXEMPTIONS.some(({ suffix }) => hasSuffix(file, suffix));
    },
    /**
    @param {LineCounts} lines
    @returns {number}
    */
    linePercent: function linePercent(lines) {
      if (lines.count === 0) {
        return 0;
      }
      return (lines.covered / lines.count) * PERCENT_SCALE;
    },
    /**
    @param {string} reportJson
    @returns {{ files: CoverageFile[], rows: CoverageRow[] }}
    */
    loadCoverage: function loadCoverage(reportJson) {
      const files = coverageFiles(reportJson),
        rows = buildRows(files, readBaseline());
      return { files, rows };
    },
    logExemptions: function logExemptions() {
      console.log("\nExempt:");
      for (const { suffix, reason } of EXEMPTIONS) {
        console.log(`  ${suffix.replace(/^\//, "")}: ${reason}`);
      }
    },
    /**
    @param {CoverageRow} row
    @param {string} status
    */
    logRow: function logRow(row, status) {
      let counts = "no files matched";
      if (row.count !== 0) {
        counts = `${row.covered}/${row.count}`;
      }
      const metrics = `${row.name.padEnd(METRIC_NAME_WIDTH)} ${row.percent.toFixed(1).padStart(METRIC_PERCENT_WIDTH)}%  (${counts})`,
        requirement = `floor ${row.floor}%  ${baselineLabel(row)}`;
      console.log(`${metrics}  ${requirement}  ${status}`);
    },
    /** @param {Array<{ drop: number, floorOk: boolean, ratchetOk: boolean, row: CoverageRow }>} outcomes */
    logRows: function logRows(outcomes) {
      for (const { floorOk, ratchetOk, row } of outcomes) {
        let status = "FAIL";
        if (floorOk && ratchetOk) {
          status = "ok";
        }
        logRow(row, status);
      }
    },
    /** @param {{ key: string, rows: Record<string, number>, at: string }} stamp */
    logStampStatus: function logStampStatus(stamp) {
      const rows = Object.entries(stamp.rows)
        .map(([name, percent]) => `${name} ${percent.toFixed(1)}%`)
        .join(", ");
      console.log(`coverage: green for this tree (${rows}) at ${stamp.at}`);
    },
    /** @param {Exemption[]} unmatchedExemptions */
    logUnmatchedExemptions: function logUnmatchedExemptions(
      unmatchedExemptions,
    ) {
      if (unmatchedExemptions.length === 0) {
        return;
      }
      console.log("\nExemptions that matched no file:");
      for (const { suffix } of unmatchedExemptions) {
        console.log(`  ${suffix.replace(/^\//, "")}`);
      }
    },
    /** @returns {string} */
    measureReport: function measureReport() {
      // Members must rebuild here too: their instrumented binaries embed this
      // Worktree's paths.
      const cleaned = cleanWorkspaceMembers({
        environment: coverageEnvironment(LLVM_TARGET_PATH),
      });
      if (cleaned !== 0) {
        throw new Error("could not clean workspace members");
      }
      cargo(["llvm-cov", "-p", PACKAGE, "--no-report"]);
      // Cargo-llvm-cov skips tests.rs, *_tests.rs, and tests/ by default; moved
      // Unit tests stay in the measured source tree like they were inline.
      return cargo([
        "llvm-cov",
        "report",
        "--json",
        "--summary-only",
        "--no-default-ignore-filename-regex",
      ]);
    },
    /**
    @param {CoverageFile[]} files
    @returns {Exemption[]}
    */
    missingExemptions: function missingExemptions(files) {
      return EXEMPTIONS.filter(({ suffix }) =>
        files.every((file) => !hasSuffix(file, suffix)),
      );
    },
    /**
    Map an extracted test file back to the source module it belongs to, so a module and its moved tests stay one per-file unit as they were inline.
    @param {string} filename
    @returns {string}
    */
    modulePath: function modulePath(filename) {
      const path = normalizePath(filename),
        match = /\/(?:tests|coverage_tests)\.rs$/.exec(path);
      if (!match) {
        return path;
      }
      return testOwnerPath(path, path.slice(0, -match[0].length));
    },
    /**
    @param {string} filename
    @returns {string}
    */
    normalizePath: function normalizePath(filename) {
      return filename.replaceAll("\\", "/");
    },
    /**
    @param {CoverageFile[]} files
    @returns {FileFailure[]}
    */
    perFileFailures: function perFileFailures(files) {
      /** @type {Map<string, { filename: string, count: number, covered: number, sourceLines: number }>} */
      const modules = new Map();
      for (const file of files) {
        if (isExempt(file)) {
          continue;
        }
        const filename = modulePath(file.filename),
          entry = modules.get(filename) ?? {
            count: 0,
            covered: 0,
            filename,
            sourceLines: 0,
          };
        entry.count += file.summary.lines.count;
        entry.covered += file.summary.lines.covered;
        entry.sourceLines += fileLineCount(file);
        modules.set(filename, entry);
      }
      return modules
        .values()
        .filter((file) => file.sourceLines > PER_FILE_MIN_LINES)
        .map((file) => {
          const returnValue = {
            count: file.count,
            covered: file.covered,
            filename: file.filename.replace(/.*server-rust\//, ""),
            percent: linePercent(file),
          };
          return returnValue;
        })
        .filter((file) => file.percent < PER_FILE_FLOOR)
        .toArray();
    },
    /**
    @param {Array<{ drop: number, floorOk: boolean, ratchetOk: boolean, row: CoverageRow }>} outcomes
    @returns {Array<CoverageRow & { drop: number }>}
    */
    ratchetFailuresFrom: function ratchetFailuresFrom(outcomes) {
      return outcomes
        .filter(({ ratchetOk }) => !ratchetOk)
        .map(({ drop, row }) => ({ ...row, drop }));
    },
    /** @returns {Record<string, number>} */
    readBaseline: function readBaseline() {
      if (!existsSync(BASELINE_PATH)) {
        return {};
      }
      return JSON.parse(readFileSync(BASELINE_PATH, "utf8"));
    },
    /** @returns {string} */
    readCoverageReport: function readCoverageReport() {
      try {
        return measureReport();
      } catch (error) {
        removeStamp();
        throw error;
      }
    },
    removeStamp: function removeStamp() {
      rmSync(STAMP_PATH, { force: true });
    },
    /**
    @param {CoverageRow[]} rows
    @param {CoverageFile[]} files
    @returns {number}
    */
    report: function report(rows, files) {
      console.log(`Rust line coverage (${PACKAGE})`);
      const { failed, ratchetFailures } = reportRows(rows);
      reportRatchetFailures(ratchetFailures);
      return failed + reportPerFileFailures(files) + reportExemptions(files);
    },
    /** @param {number} failed */
    reportCoverageFailure: function reportCoverageFailure(failed) {
      removeStamp();
      console.error(`${failed} coverage check(s) failed.`);
      process.exitCode = 1;
    },
    /**
    @param {CoverageFile[]} files
    @returns {number}
    */
    reportExemptions: function reportExemptions(files) {
      const unmatchedExemptions = missingExemptions(files);
      logUnmatchedExemptions(unmatchedExemptions);
      logExemptions();
      return unmatchedExemptions.length;
    },
    /**
    @param {CoverageFile[]} files
    @returns {number}
    */
    reportPerFileFailures: function reportPerFileFailures(files) {
      const fileFailures = perFileFailures(files);
      if (fileFailures.length === 0) {
        return 0;
      }
      console.log(
        `\nFiles over ${PER_FILE_MIN_LINES} lines below ${PER_FILE_FLOOR}%:`,
      );
      for (const file of fileFailures) {
        console.log(
          `${file.filename} ${file.percent.toFixed(1)}%  ` +
            `(${file.covered}/${file.count})`,
        );
      }
      return fileFailures.length;
    },
    /** @param {Array<CoverageRow & { drop: number }>} ratchetFailures */
    reportRatchetFailures: function reportRatchetFailures(ratchetFailures) {
      if (ratchetFailures.length === 0) {
        return;
      }
      console.log(
        `\nRows more than ${RATCHET_TOLERANCE} points below baseline:`,
      );
      for (const row of ratchetFailures) {
        console.log(
          `${row.name} ${row.percent.toFixed(1)}% is ` +
            `${row.drop.toFixed(2)} points below ` +
            `baseline ${/** @type {number} */ (row.baseline).toFixed(1)}%`,
        );
      }
    },
    /**
    @param {CoverageRow[]} rows
    @returns {{ failed: number, ratchetFailures: Array<CoverageRow & { drop: number }> }}
    */
    reportRows: function reportRows(rows) {
      const outcomes = rows.map((row) => ({ ...rowStatus(row), row }));
      logRows(outcomes);
      return {
        failed: failedRowCount(outcomes),
        ratchetFailures: ratchetFailuresFrom(outcomes),
      };
    },
    /** @param {string} message */
    reportStatusError: function reportStatusError(message) {
      console.error(message);
      process.exitCode = 1;
    },
    /**
    @param {number} value
    @returns {number}
    */
    round1: function round1(value) {
      return (
        Math.round(value * DECIMAL_ROUNDING_SCALE) / DECIMAL_ROUNDING_SCALE
      );
    },
    /**
    @param {CoverageRow} row
    @returns {{ drop: number, floorOk: boolean, ratchetOk: boolean }}
    */
    rowStatus: function rowStatus(row) {
      let drop = 0;
      if (row.baseline !== undefined) {
        drop = row.baseline - row.percent;
      }
      const isFloorOk = row.percent >= row.floor,
        isRatchetOk = drop <= RATCHET_TOLERANCE + RATCHET_EPSILON;
      return { drop, floorOk: isFloorOk, ratchetOk: isRatchetOk };
    },
    run: function run() {
      // Run the instrumented suite once, then read the report from the same data.
      // A thrown run leaves no stamp, so status cannot report an old green result.
      const reportJson = readCoverageReport(),
        { files, rows } = loadCoverage(reportJson),
        failed = report(rows, files);
      if (failed > 0) {
        reportCoverageFailure(failed);
        return;
      }
      updateBaseline(rows);
      writeStamp(rows);
    },
    status: function status() {
      if (!existsSync(STAMP_PATH)) {
        reportStatusError(
          "coverage: no stamp for this worktree. Run pnpm test:editor:rust:cov.",
        );
        return;
      }
      const stamp =
        /** @type {{ key: string, rows: Record<string, number>, at: string }} */
        (JSON.parse(readFileSync(STAMP_PATH, "utf8")));
      if (stamp.key !== treeKey()) {
        reportStatusError(
          "coverage: stamp is stale. Rust files changed since the last green " +
            "run. Run pnpm test:editor:rust:cov.",
        );
        return;
      }
      logStampStatus(stamp);
    },
    /**
    @param {CoverageFile[]} files
    @param {string} [path]
    @returns {LineCounts}
    */
    sumLines: function sumLines(files, path) {
      const lines = { count: 0, covered: 0 };
      for (const file of files) {
        if (isExempt(file)) {
          continue;
        }
        if (path && !normalizePath(file.filename).includes(path)) {
          continue;
        }
        lines.count += file.summary.lines.count;
        lines.covered += file.summary.lines.covered;
      }
      return lines;
    },
    /**
    @param {string} path
    @param {string} directory
    @returns {string}
    */
    testOwnerPath: function testOwnerPath(path, directory) {
      const parent = directory.slice(0, directory.lastIndexOf("/")),
        name = directory.slice(directory.lastIndexOf("/") + 1),
        sibling = normalizePath(join(parent, `${name}.rs`)),
        root = normalizePath(join(directory, "lib.rs"));
      if (existsSync(join(directory, "mod.rs"))) {
        return normalizePath(join(directory, "mod.rs"));
      }
      if (existsSync(sibling)) {
        return sibling;
      }
      if (existsSync(root)) {
        return root;
      }
      return path;
    },
    // The stamp answers one question: did the last green run measure this tree?
    // Hash the working tree, not the index, because that is what `llvm-cov` read.
    /** @returns {string} */
    treeKey: function treeKey() {
      const list = execFileSync(
          "git",
          [
            "ls-files",
            "-z",
            "--cached",
            "--others",
            "--exclude-standard",
            "--",
            ...KEY_PATHS,
          ],
          { cwd: ROOT, encoding: "utf8" },
        ),
        paths = list.split("\0").filter(Boolean),
        digestOfPaths = function digestOfPaths() {
          const hash = createHash("sha256");
          for (const path of paths) {
            hash.update(path);
            hash.update("\0");
            try {
              hash.update(readFileSync(join(ROOT, path)));
            } catch {
              hash.update("<missing>");
            }
            hash.update("\0");
          }
          return hash.digest("hex");
        };
      paths.sort((left, right) => Number(left > right) - Number(left < right));
      return digestOfPaths();
    },
    /** @param {CoverageRow[]} rows */
    updateBaseline: function updateBaseline(rows) {
      const raised = rows.filter(
        (row) =>
          row.baseline === undefined || round1(row.percent) > row.baseline,
      );
      if (raised.length === 0) {
        return;
      }
      writeBaseline(rows);
      console.log(
        `\nBaseline updated: ${raised.map((row) => baselineChangeLabel(row)).join(", ")}`,
      );
    },
    /** @param {CoverageRow[]} rows */
    writeBaseline: function writeBaseline(rows) {
      /** @type {Record<string, number>} */
      const next = {};
      for (const row of rows) {
        next[row.name] = round1(Math.max(row.percent, row.baseline ?? 0));
      }
      writeFileSync(BASELINE_PATH, `${JSON.stringify(next, undefined, 2)}\n`);
    },
    /** @param {CoverageRow[]} rows */
    writeStamp: function writeStamp(rows) {
      // A fresh checkout has no target/ because the gate writes outside it.
      mkdirSync(dirname(fileURLToPath(STAMP_PATH)), { recursive: true });
      const stamp = createStamp(rows);
      writeFileSync(STAMP_PATH, `${JSON.stringify(stamp, undefined, 2)}\n`);
      console.log(
        `Coverage stamp: ${relative(ROOT, fileURLToPath(STAMP_PATH))}`,
      );
    },
  },
  {
    baselineChangeLabel,
    baselineLabel,
    baselineValue,
    buildRows,
    cargo,
    clean,
    coverageEnvironment,
    coverageFiles,
    coverageRow,
    createStamp,
    failedRowCount,
    fileLineCount,
    hasSuffix,
    isExempt,
    linePercent,
    loadCoverage,
    logExemptions,
    logRow,
    logRows,
    logStampStatus,
    logUnmatchedExemptions,
    measureReport,
    missingExemptions,
    modulePath,
    normalizePath,
    perFileFailures,
    ratchetFailuresFrom,
    readBaseline,
    readCoverageReport,
    removeStamp,
    report,
    reportCoverageFailure,
    reportExemptions,
    reportPerFileFailures,
    reportRatchetFailures,
    reportRows,
    reportStatusError,
    round1,
    rowStatus,
    run,
    status,
    sumLines,
    testOwnerPath,
    treeKey,
    updateBaseline,
    writeBaseline,
    writeStamp,
  } = functions,
  { cargoEnvironment, cleanWorkspaceMembers, resolveTargetDirectory } =
    cargoCache,
  { dirname, join, relative } = nodePath,
  PACKAGE = "editor_server_rust",
  OVERALL_FLOOR = 95,
  MODULES = [
    { floor: 95, name: "archive", path: "/src/archive/" },
    { floor: 95, name: "scrape", path: "/src/scrape/" },
    { floor: 95, name: "images", path: "/src/images" },
  ],
  PER_FILE_MIN_LINES = 100,
  PER_FILE_FLOOR = 90,
  RATCHET_TOLERANCE = 0.5,
  ROOT = fileURLToPath(new URL("..", import.meta.url)),
  BASELINE_PATH = new URL("coverage-baseline.json", import.meta.url),
  STAMP_PATH = new URL("../target/coverage-stamp.json", import.meta.url),
  // `cargo-llvm-cov` deletes and merges every profraw under one target dir, so two
  // Worktrees running coverage from a shared dir corrupt each other's profiles.
  // Give each worktree its own instrumented dir under the cache; the plain gate
  // Build still shares dependency artifacts.
  WORKTREE_KEY_LENGTH = 12,
  PERCENT_SCALE = 100,
  DECIMAL_ROUNDING_SCALE = 10,
  RATCHET_EPSILON = 1e-9,
  METRIC_NAME_WIDTH = 10,
  METRIC_PERCENT_WIDTH = 5,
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
  EXEMPTIONS = [
    {
      reason:
        "attaches to a live Chrome over CDP via chromiumoxide; there is no unit harness for the browser session",
      suffix: "/src/scrape/browser.rs",
    },
    {
      reason: "binary wiring only; it starts the server and holds no logic",
      suffix: "/src/main.rs",
    },
  ],
  mode = process.argv[2];

if (mode === "--status") {
  status();
} else if (mode === "--clean") {
  clean();
} else if (mode) {
  console.error(`Unknown argument: ${mode}`);
  process.exitCode = 2;
} else {
  run();
}
