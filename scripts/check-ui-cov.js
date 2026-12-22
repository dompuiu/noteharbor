#!/usr/bin/env node
// Line coverage for the React editor UI.
//
// Instrumented runs stay out of the commit path. Run this after UI changes:
//
//   $ pnpm test:editor:ui:cov        run the suite, check floors and the baseline
//   $ pnpm test:editor:ui:cov:status is the last green run still valid for this tree?
//   $ pnpm clean:editor:ui:cov       drop the coverage report and the stamp
//
// The overall floor catches broad regressions. Each directory below carries
// Its own floor so a high global number cannot hide a drop there. Files over
// PER_FILE_MIN_LINES need their own floor too, so a large file cannot ride
// The aggregate.
//
// Floors are the backstop. A green run also records each row in
// `ui-coverage-baseline.json`, and a later run fails when a row falls more than
// RATCHET_TOLERANCE points below its recorded value. The baseline only moves
// Up. To pin a row lower on purpose, edit `ui-coverage-baseline.json` in the
// Same commit that drops the row and say why in the commit message.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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
        ...DIRECTORIES.map(({ name, path, floor }) => {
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
    clean: function clean() {
      rmSync(STAMP_PATH, { force: true });
      rmSync(REPORT_DIR, { force: true, recursive: true });
      console.log("UI coverage report and stamp removed.");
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
    @param {number} failed
    @returns {boolean}
    */
    doesHandleFailure: function doesHandleFailure(failed) {
      if (failed === 0) {
        return false;
      }
      reportCoverageFailure(failed);
      return true;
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
    /** @returns {{ files: CoverageFile[], rows: CoverageRow[] }} */
    loadUiCoverage: function loadUiCoverage() {
      const files = readFiles(),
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
      console.log(`UI coverage: green for this tree (${rows}) at ${stamp.at}`);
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
    /** @param {unknown} error */
    markSuiteFailed: function markSuiteFailed(error) {
      const status = /** @type {{ status?: unknown }} */ (error).status;
      if (typeof status === "number") {
        process.exitCode = status;
      } else {
        process.exitCode = 1;
      }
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
      return files
        .filter((file) => !isExempt(file))
        .filter((file) => file.summary.lines.count > 0)
        .filter((file) => fileLineCount(file) > PER_FILE_MIN_LINES)
        .map((file) => {
          const returnValue = {
            filename: normalizePath(file.filename).replace(/.*ui-react\//, ""),
            ...file.summary.lines,
            percent: linePercent(file.summary.lines),
          };
          return returnValue;
        })
        .filter((file) => file.percent < PER_FILE_FLOOR);
    },
    prepareUiReport: function prepareUiReport() {
      if (!runSuite()) {
        removeStamp();
        return false;
      }
      if (!existsSync(REPORT_PATH)) {
        reportMissingReport();
        return false;
      }
      return true;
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
    /** @returns {CoverageFile[]} */
    readFiles: function readFiles() {
      /** @type {Record<string, { lines: { total: number, covered: number } }>} */
      const summary = JSON.parse(readFileSync(REPORT_PATH, "utf8"));
      return Object.entries(summary)
        .filter(([filename]) => filename !== "total")
        .map(([filename, entry]) => {
          const returnValue = {
            filename,
            summary: {
              lines: {
                count: entry.lines.total,
                covered: entry.lines.covered,
              },
            },
          };
          return returnValue;
        })
        .filter((file) =>
          normalizePath(file.filename).includes("/apps/editor/ui-react/"),
        );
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
      console.log("TypeScript UI line coverage (editor_ui_react)");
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
    reportMissingReport: function reportMissingReport() {
      removeStamp();
      console.error(
        `UI coverage: report missing at ${relative(ROOT, REPORT_PATH)}.`,
      );
      process.exitCode = 1;
    },
    reportMissingVitest: function reportMissingVitest() {
      console.error("UI coverage: vitest is not installed; run pnpm install.");
      process.exitCode = 1;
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
      // A failed run leaves no stamp, so status cannot report an old green result.
      if (!prepareUiReport()) {
        return;
      }
      const { files, rows } = loadUiCoverage();
      if (doesHandleFailure(report(rows, files))) {
        return;
      }
      updateBaseline(rows);
      writeStamp(rows);
    },
    runSuite: function runSuite() {
      const vitest = join(UI_ROOT, "node_modules", "vitest", "vitest.mjs");
      if (!existsSync(vitest)) {
        reportMissingVitest();
        return false;
      }
      try {
        execFileSync(process.execPath, [vitest, "run", "--coverage"], {
          cwd: UI_ROOT,
          stdio: "inherit",
        });
        return true;
      } catch (error) {
        markSuiteFailed(error);
        return false;
      }
    },
    status: function status() {
      if (!existsSync(STAMP_PATH)) {
        reportStatusError(
          "UI coverage: no stamp for this worktree. Run pnpm test:editor:ui:cov.",
        );
        return;
      }
      const stamp =
        /** @type {{ key: string, rows: Record<string, number>, at: string }} */
        (JSON.parse(readFileSync(STAMP_PATH, "utf8")));
      if (stamp.key !== treeKey()) {
        reportStatusError(
          "UI coverage: stamp is stale. UI files changed since the last green " +
            "run. Run pnpm test:editor:ui:cov.",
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
    // The stamp answers one question: did the last green run measure this tree?
    // Hash the working tree, not the index, because that is what Vitest read.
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
    clean,
    coverageRow,
    createStamp,
    failedRowCount,
    fileLineCount,
    doesHandleFailure,
    hasSuffix,
    isExempt,
    linePercent,
    loadUiCoverage,
    logExemptions,
    logRow,
    logRows,
    logStampStatus,
    logUnmatchedExemptions,
    markSuiteFailed,
    missingExemptions,
    normalizePath,
    perFileFailures,
    prepareUiReport,
    ratchetFailuresFrom,
    readBaseline,
    readFiles,
    removeStamp,
    report,
    reportCoverageFailure,
    reportExemptions,
    reportMissingReport,
    reportMissingVitest,
    reportPerFileFailures,
    reportRatchetFailures,
    reportRows,
    reportStatusError,
    round1,
    rowStatus,
    run,
    runSuite,
    status,
    sumLines,
    treeKey,
    updateBaseline,
    writeBaseline,
    writeStamp,
  } = functions,
  { dirname, join, relative } = nodePath,
  OVERALL_FLOOR = 95,
  DIRECTORIES = [
    { floor: 87, name: "components", path: "/src/components/" },
    { floor: 94, name: "note-form", path: "/src/components/note-form/" },
    { floor: 88.5, name: "lib", path: "/src/lib/" },
  ],
  PER_FILE_MIN_LINES = 100,
  PER_FILE_FLOOR = 29,
  RATCHET_TOLERANCE = 0.5,
  RATCHET_EPSILON = 1e-9,
  PERCENT_SCALE = 100,
  DECIMAL_ROUNDING_SCALE = 10,
  METRIC_NAME_WIDTH = 10,
  METRIC_PERCENT_WIDTH = 5,
  ROOT = fileURLToPath(new URL("..", import.meta.url)),
  UI_ROOT = join(ROOT, "apps", "editor", "ui-react"),
  REPORT_DIR = join(ROOT, "target", "ui-coverage"),
  REPORT_PATH = join(REPORT_DIR, "coverage-summary.json"),
  BASELINE_PATH = new URL("ui-coverage-baseline.json", import.meta.url),
  STAMP_PATH = new URL("../target/ui-coverage-stamp.json", import.meta.url),
  KEY_PATHS = [
    "apps/editor/ui-react",
    "pnpm-lock.yaml",
    "package.json",
    "scripts/check-ui-cov.js",
    "scripts/ui-coverage-baseline.json",
  ],
  // Files that cannot be measured by this suite, with the reason each one is
  // Left out of the aggregate and the per-file rule.
  EXEMPTIONS = [
    {
      reason: "app entry wiring only; it mounts React and holds no logic",
      suffix: "/src/main.tsx",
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
