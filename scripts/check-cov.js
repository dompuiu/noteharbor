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

const { cargoEnvironment, cleanWorkspaceMembers, resolveTargetDirectory } =
    cargoCache,
  { dirname, join, relative } = nodePath,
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
  STAMP_PATH = new URL("../target/coverage-stamp.json", import.meta.url),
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
  {
    baselineChangeLabel,
    baselineLabel,
    baselineValue,
    buildRows,
    cargo,
    clean,
    collectCoverageFiles,
    coverageEnvironment,
    coverageFile,
    coverageFiles,
    coverageRow,
    createStamp,
    failedRowCount,
    fileLineCount,
    hasSuffix,
    isExempt,
    isRecord,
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
    numberRecord,
    perFileFailures,
    ratchetFailuresFrom,
    readBaseline,
    readCoverageReport,
    readStamp,
    removeStamp,
    report,
    reportCoverageFailure,
    reportExemptions,
    reportPerFileFailures,
    reportFiles,
    reportRatchetFailures,
    reportRows,
    reportStatusError,
    round1,
    rowStatus,
    run,
    stampFrom,
    status,
    sumLines,
    testOwnerPath,
    treeKey,
    updateBaseline,
    writeBaseline,
    writeStamp,
  } = {
    /**
    @param {CoverageRow} row
    @returns {string}
    */
    baselineChangeLabel: (row) => {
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
    baselineLabel: (row) => {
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
    @param {Readonly<Record<string, number>>} baseline
    @param {string} name
    @returns {number | undefined}
    */
    baselineValue: (baseline, name) => {
      const value = baseline[name];
      if (typeof value === "number") {
        return value;
      }
      return void 0;
    },
    /**
    @param {readonly CoverageFile[]} files
    @param {Readonly<Record<string, number>>} baseline
    @returns {readonly CoverageRow[]}
    */
    buildRows: (files, baseline) => {
      /** @type {readonly CoverageRowInput[]} */
      const rows = [
        { name: "overall", ...sumLines(files), floor: OVERALL_FLOOR },
        ...MODULES.map(({ name, path, floor }) => {
          const returnValue = {
            floor,
            name,
            ...sumLines(files, path),
          };
          return returnValue;
        }),
      ];
      return rows.map((row) => coverageRow(row, baseline));
    },
    /**
    @param {readonly string[]} arguments_
    @param {readonly (import("node:child_process").IOType | null | undefined)[]} [stdio]
    @returns {string}
    */
    cargo: (arguments_, stdio = ["inherit", "pipe", "inherit"]) => {
      const output = execFileSync("cargo", [...arguments_], {
        encoding: "utf8",
        env: coverageEnvironment(),
        stdio: [...stdio],
      });
      return output;
    },
    clean: () => {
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
    @param {readonly unknown[]} rawFiles
    @returns {readonly CoverageFile[]}
    */
    collectCoverageFiles: (rawFiles) => {
      /** @type {CoverageFile[]} */
      const files = [];
      for (const rawFile of rawFiles) {
        const file = coverageFile(rawFile);
        if (file !== undefined) {
          files.push(file);
        }
      }
      // Integration tests under tests/ stay outside the measured source tree.
      return files.filter((file) =>
        normalizePath(file.filename).includes("/server-rust/src/"),
      );
    },
    /**
    @param {string} [targetDirectory]
    @returns {NodeJS.ProcessEnv}
    */
    coverageEnvironment: (targetDirectory = COVERAGE_TARGET_PATH) => {
      const environment = cargoEnvironment(process.env, targetDirectory);
      // An exported `cargo-llvm-cov` target dir would send artifacts outside the one
      // This script cleans and reads.
      delete environment.CARGO_LLVM_COV_TARGET_DIR;
      return environment;
    },
    /**
    @param {unknown} value
    @returns {CoverageFile | undefined}
    */
    coverageFile: (value) => {
      if (
        !isRecord(value) ||
        typeof value.filename !== "string" ||
        !isRecord(value.summary) ||
        !isRecord(value.summary.lines)
      ) {
        return void 0;
      }
      const { lines } = value.summary;
      if (
        typeof lines.count !== "number" ||
        typeof lines.covered !== "number"
      ) {
        return void 0;
      }
      return {
        filename: value.filename,
        summary: { lines: { count: lines.count, covered: lines.covered } },
      };
    },
    /**
    @param {string} reportJson
    @returns {readonly CoverageFile[]}
    */
    coverageFiles: (reportJson) => {
      const parsed = /** @type {unknown} */ (JSON.parse(reportJson)),
        rawFiles = reportFiles(parsed);
      if (rawFiles === undefined) {
        return [];
      }
      return collectCoverageFiles(rawFiles);
    },
    /**
    @param {{ readonly name: string, readonly count: number, readonly covered: number, readonly floor: number }} row
    @param {Readonly<Record<string, number>>} baseline
    @returns {CoverageRow}
    */
    coverageRow: (row, baseline) => {
      const returnValue = {
        ...row,
        baseline: baselineValue(baseline, row.name),
        percent: linePercent(row),
      };
      return returnValue;
    },
    /**
    @param {readonly CoverageRow[]} rows
    @returns {{ readonly at: string, readonly key: string, readonly rows: Record<string, number> }}
    */
    createStamp: (rows) => {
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
    @param {readonly RowOutcome[]} outcomes
    @returns {number}
    */
    failedRowCount: (outcomes) => {
      const returnValue = outcomes.filter(
        ({ floorOk, ratchetOk }) => !floorOk || !ratchetOk,
      ).length;
      return returnValue;
    },
    /**
    @param {CoverageFile} file
    @returns {number}
    */
    fileLineCount: (file) => {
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
    hasSuffix: (file, suffix) => normalizePath(file.filename).endsWith(suffix),
    /**
    @param {CoverageFile} file
    @returns {boolean}
    */
    isExempt: (file) =>
      EXEMPTIONS.some(({ suffix }) => hasSuffix(file, suffix)),
    /**
    @param {unknown} value
    @returns {value is Record<string, unknown>}
    */
    isRecord: (value) => typeof value === "object" && value !== null,
    /**
    @param {LineCounts} lines
    @returns {number}
    */
    linePercent: (lines) => {
      if (lines.count === 0) {
        return 0;
      }
      return (lines.covered / lines.count) * PERCENT_SCALE;
    },
    /**
    @param {string} reportJson
    @returns {{ files: readonly CoverageFile[], rows: readonly CoverageRow[] }}
    */
    loadCoverage: (reportJson) => {
      const files = coverageFiles(reportJson),
        rows = buildRows(files, readBaseline());
      return { files, rows };
    },
    logExemptions: () => {
      console.log("\nExempt:");
      for (const { suffix, reason } of EXEMPTIONS) {
        console.log(`  ${suffix.replace(/^\//, "")}: ${reason}`);
      }
    },
    /**
    @param {CoverageRow} row
    @param {string} status
    */
    logRow: (row, status) => {
      let counts = "no files matched";
      if (row.count !== 0) {
        counts = `${row.covered}/${row.count}`;
      }
      const metrics = `${row.name.padEnd(METRIC_NAME_WIDTH)} ${row.percent.toFixed(1).padStart(METRIC_PERCENT_WIDTH)}%  (${counts})`,
        requirement = `floor ${row.floor}%  ${baselineLabel(row)}`;
      console.log(`${metrics}  ${requirement}  ${status}`);
    },
    /** @param {readonly RowOutcome[]} outcomes */
    logRows: (outcomes) => {
      for (const { floorOk, ratchetOk, row } of outcomes) {
        let status = "FAIL";
        if (floorOk && ratchetOk) {
          status = "ok";
        }
        logRow(row, status);
      }
    },
    /** @param {CoverageStamp} stamp */
    logStampStatus: (stamp) => {
      /** @type {string[]} */
      const rows = [];
      for (const [name, percent] of Object.entries(stamp.rows)) {
        rows.push(`${name} ${percent.toFixed(1)}%`);
      }
      console.log(
        `coverage: green for this tree (${rows.join(", ")}) at ${stamp.at}`,
      );
    },
    /** @param {readonly Exemption[]} unmatchedExemptions */
    logUnmatchedExemptions: (unmatchedExemptions) => {
      if (unmatchedExemptions.length === 0) {
        return;
      }
      console.log("\nExemptions that matched no file:");
      for (const { suffix } of unmatchedExemptions) {
        console.log(`  ${suffix.replace(/^\//, "")}`);
      }
    },
    /** @returns {string} */
    measureReport: () => {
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
    @param {readonly CoverageFile[]} files
    @returns {readonly Exemption[]}
    */
    missingExemptions: (files) => {
      const returnValue = EXEMPTIONS.filter(({ suffix }) =>
        files.every((file) => !hasSuffix(file, suffix)),
      );
      return returnValue;
    },
    /**
    Map an extracted test file back to the source module it belongs to, so a module and its moved tests stay one per-file unit as they were inline.
    @param {string} filename
    @returns {string}
    */
    modulePath: (filename) => {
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
    normalizePath: (filename) => filename.replaceAll("\\", "/"),
    /**
    @param {unknown} value
    @returns {Record<string, number> | undefined}
    */
    numberRecord: (value) => {
      if (!isRecord(value)) {
        return void 0;
      }
      /** @type {Record<string, number>} */
      const record = {};
      for (const [key, entry] of Object.entries(value)) {
        if (typeof entry === "number") {
          record[key] = entry;
        }
      }
      return record;
    },
    /**
    @param {readonly CoverageFile[]} files
    @returns {readonly FileFailure[]}
    */
    perFileFailures: (files) => {
      /** @type {Map<string, ModuleFile>} */
      const modules = new Map(),
        includedFiles = files.filter((entry) => !isExempt(entry));
      for (const file of includedFiles) {
        const filename = modulePath(file.filename),
          entry = modules.get(filename) ?? {
            count: 0,
            covered: 0,
            filename,
            sourceLines: 0,
          };
        modules.set(filename, {
          count: entry.count + file.summary.lines.count,
          covered: entry.covered + file.summary.lines.covered,
          filename,
          sourceLines: entry.sourceLines + fileLineCount(file),
        });
      }
      return modules
        .values()
        .filter((file) => file.sourceLines > PER_FILE_MIN_LINES)
        .map((file) => {
          /** @type {FileFailure} */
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
    @param {readonly RowOutcome[]} outcomes
    @returns {readonly (CoverageRow & { readonly drop: number })[]}
    */
    ratchetFailuresFrom: (outcomes) => {
      const returnValue = outcomes
        .filter(({ ratchetOk }) => !ratchetOk)
        .map(({ drop, row }) => ({ ...row, drop }));
      return returnValue;
    },
    /** @returns {Record<string, number>} */
    readBaseline: () => {
      if (!existsSync(BASELINE_PATH)) {
        return {};
      }
      const parsed = /** @type {unknown} */ (
        JSON.parse(readFileSync(BASELINE_PATH, "utf8"))
      );
      return numberRecord(parsed) ?? {};
    },
    /** @returns {string} */
    readCoverageReport: () => {
      try {
        return measureReport();
      } catch (error) {
        removeStamp();
        throw error;
      }
    },
    /** @returns {CoverageStamp | undefined} */
    readStamp: () => {
      if (!existsSync(STAMP_PATH)) {
        reportStatusError(
          "coverage: no stamp for this worktree. Run pnpm test:editor:rust:cov.",
        );
        return void 0;
      }
      const parsed = /** @type {unknown} */ (
          JSON.parse(readFileSync(STAMP_PATH, "utf8"))
        ),
        stamp = stampFrom(parsed);
      if (stamp === undefined) {
        reportStatusError("coverage: stamp is malformed.");
        return void 0;
      }
      return stamp;
    },
    removeStamp: () => {
      rmSync(STAMP_PATH, { force: true });
    },
    /**
    @param {readonly CoverageRow[]} rows
    @param {readonly CoverageFile[]} files
    @returns {number}
    */
    report: (rows, files) => {
      console.log(`Rust line coverage (${PACKAGE})`);
      const { failed, ratchetFailures } = reportRows(rows);
      reportRatchetFailures(ratchetFailures);
      return failed + reportPerFileFailures(files) + reportExemptions(files);
    },
    /** @param {number} failed */
    reportCoverageFailure: (failed) => {
      removeStamp();
      console.error(`${failed} coverage check(s) failed.`);
      process.exitCode = 1;
    },
    /**
    @param {readonly CoverageFile[]} files
    @returns {number}
    */
    reportExemptions: (files) => {
      const unmatchedExemptions = missingExemptions(files);
      logUnmatchedExemptions(unmatchedExemptions);
      logExemptions();
      return unmatchedExemptions.length;
    },
    /**
    @param {string} reportJson
    @returns {readonly CoverageFile[]}
    */
    /**
    @param {unknown} value
    @returns {readonly unknown[] | undefined}
    */
    reportFiles: (value) => {
      if (!isRecord(value) || !Array.isArray(value.data)) {
        return void 0;
      }
      const [first] = /** @type {readonly unknown[]} */ (value.data);
      if (!isRecord(first) || !Array.isArray(first.files)) {
        return void 0;
      }
      return /** @type {readonly unknown[]} */ (first.files);
    },
    /**
    @param {readonly CoverageFile[]} files
    @returns {number}
    */
    reportPerFileFailures: (files) => {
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
    /** @param {readonly (CoverageRow & { readonly drop: number })[]} ratchetFailures */
    reportRatchetFailures: (ratchetFailures) => {
      if (ratchetFailures.length === 0) {
        return;
      }
      console.log(
        `\nRows more than ${RATCHET_TOLERANCE} points below baseline:`,
      );
      for (const row of ratchetFailures) {
        const baseline = row.baseline ?? row.percent;
        console.log(
          `${row.name} ${row.percent.toFixed(1)}% is ` +
            `${row.drop.toFixed(2)} points below ` +
            `baseline ${baseline.toFixed(1)}%`,
        );
      }
    },
    /**
    @param {readonly CoverageRow[]} rows
    @returns {{ failed: number, ratchetFailures: readonly (CoverageRow & { readonly drop: number })[] }}
    */
    reportRows: (rows) => {
      const outcomes = rows.map((row) => ({ ...rowStatus(row), row }));
      logRows(outcomes);
      return {
        failed: failedRowCount(outcomes),
        ratchetFailures: ratchetFailuresFrom(outcomes),
      };
    },
    /** @param {string} message */
    reportStatusError: (message) => {
      console.error(message);
      process.exitCode = 1;
    },
    /**
    @param {number} value
    @returns {number}
    */
    round1: (value) =>
      Math.round(value * DECIMAL_ROUNDING_SCALE) / DECIMAL_ROUNDING_SCALE,
    /**
    @param {CoverageRow} row
    @returns {{ drop: number, floorOk: boolean, ratchetOk: boolean }}
    */
    rowStatus: (row) => {
      let drop = 0;
      if (row.baseline !== undefined) {
        drop = row.baseline - row.percent;
      }
      const isFloorOk = row.percent >= row.floor,
        isRatchetOk = drop <= RATCHET_TOLERANCE + RATCHET_EPSILON;
      return { drop, floorOk: isFloorOk, ratchetOk: isRatchetOk };
    },
    run: () => {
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
    /**
    @param {unknown} value
    @returns {CoverageStamp | undefined}
    */
    stampFrom: (value) => {
      if (
        !isRecord(value) ||
        typeof value.at !== "string" ||
        typeof value.key !== "string"
      ) {
        return void 0;
      }
      const rows = numberRecord(value.rows);
      if (rows === undefined) {
        return void 0;
      }
      return { at: value.at, key: value.key, rows };
    },
    status: () => {
      const stamp = readStamp();
      if (stamp === undefined) {
        return;
      }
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
    @param {readonly CoverageFile[]} files
    @param {string} [path]
    @returns {LineCounts}
    */
    sumLines: (files, path) => {
      const lines = { count: 0, covered: 0 },
        matchingFiles = files.filter((file) => {
          const returnValue =
            !isExempt(file) &&
            (path === undefined ||
              path === "" ||
              normalizePath(file.filename).includes(path));
          return returnValue;
        });
      for (const file of matchingFiles) {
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
    testOwnerPath: (path, directory) => {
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
    treeKey: () => {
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
    /** @param {readonly CoverageRow[]} rows */
    updateBaseline: (rows) => {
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
    /** @param {readonly CoverageRow[]} rows */
    writeBaseline: (rows) => {
      /** @type {Record<string, number>} */
      const next = {};
      for (const row of rows) {
        next[row.name] = round1(Math.max(row.percent, row.baseline ?? 0));
      }
      writeFileSync(BASELINE_PATH, `${JSON.stringify(next, undefined, 2)}\n`);
    },
    /** @param {readonly CoverageRow[]} rows */
    writeStamp: (rows) => {
      // A fresh checkout has no target/ because the gate writes outside it.
      mkdirSync(dirname(fileURLToPath(STAMP_PATH)), { recursive: true });
      const stamp = createStamp(rows);
      writeFileSync(STAMP_PATH, `${JSON.stringify(stamp, undefined, 2)}\n`);
      console.log(
        `Coverage stamp: ${relative(ROOT, fileURLToPath(STAMP_PATH))}`,
      );
    },
  },
  [mode] = process.argv.slice(2);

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
