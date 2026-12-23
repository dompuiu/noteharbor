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

/** @typedef {{ readonly count: number, readonly covered: number }} LineCounts */
/** @typedef {{ readonly filename: string, readonly summary: { readonly lines: LineCounts } }} CoverageFile */
/** @typedef {{ readonly name: string, readonly count: number, readonly covered: number, readonly floor: number, readonly percent: number, readonly baseline: number | undefined }} CoverageRow */
/** @typedef {{ readonly suffix: string, readonly reason: string }} Exemption */
/** @typedef {{ readonly filename: string, readonly count: number, readonly covered: number, readonly percent: number }} FileFailure */
/** @typedef {{ readonly floor: number, readonly name: string, readonly path: string }} CoverageDirectory */
/** @typedef {{ readonly drop: number, readonly floorOk: boolean, readonly ratchetOk: boolean, readonly row: CoverageRow }} RowOutcome */
/** @typedef {{ readonly at: string, readonly key: string, readonly rows: Readonly<Record<string, number>> }} CoverageStamp */
/** @typedef {{ readonly name: string, readonly count: number, readonly covered: number, readonly floor: number }} CoverageRowInput */

const { dirname, join, relative } = nodePath,
  OVERALL_FLOOR = 95,
  DIRECTORIES = /** @type {readonly CoverageDirectory[]} */ ([
    { floor: 87, name: "components", path: "/src/components/" },
    { floor: 94, name: "note-form", path: "/src/components/note-form/" },
    { floor: 88.5, name: "lib", path: "/src/lib/" },
  ]),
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
  EXEMPTIONS = /** @type {readonly Exemption[]} */ ([
    {
      reason: "app entry wiring only; it mounts React and holds no logic",
      suffix: "/src/main.tsx",
    },
  ]),
  {
    baselineChangeLabel,
    baselineLabel,
    baselineValue,
    buildRows,
    clean,
    coverageRow,
    createStamp,
    doesHandleFailure,
    failedRowCount,
    fileLineCount,
    hasSuffix,
    isExempt,
    linePercent,
    loadUiCoverage,
    isRecord,
    logExemptions,
    logRow,
    logRows,
    logStampStatus,
    logUnmatchedExemptions,
    markSuiteFailed,
    missingExemptions,
    normalizePath,
    numberRecord,
    perFileFailures,
    prepareUiReport,
    ratchetFailuresFrom,
    readBaseline,
    readFiles,
    readStamp,
    removeStamp,
    report,
    reportCoverageFailure,
    reportExemptions,
    reportFiles,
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
    stampFrom,
    status,
    sumLines,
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
        ...DIRECTORIES.map(({ name, path, floor }) => {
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
    clean: () => {
      rmSync(STAMP_PATH, { force: true });
      rmSync(REPORT_DIR, { force: true, recursive: true });
      console.log("UI coverage report and stamp removed.");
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
    @param {number} failed
    @returns {boolean}
    */
    doesHandleFailure: (failed) => {
      if (failed === 0) {
        return false;
      }
      reportCoverageFailure(failed);
      return true;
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
    /** @returns {{ files: readonly CoverageFile[], rows: readonly CoverageRow[] }} */
    loadUiCoverage: () => {
      const files = readFiles(),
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
        `UI coverage: green for this tree (${rows.join(", ")}) at ${stamp.at}`,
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
    /** @param {unknown} error */
    markSuiteFailed: (error) => {
      let status = 1;
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof error.status === "number"
      ) {
        ({ status } = error);
      }
      process.exitCode = status;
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
      const returnValue = files
        .filter((file) => !isExempt(file))
        .filter((file) => file.summary.lines.count > 0)
        .filter((file) => fileLineCount(file) > PER_FILE_MIN_LINES)
        .map((file) => {
          /** @type {FileFailure} */
          const failure = {
            filename: normalizePath(file.filename).replace(/.*ui-react\//, ""),
            ...file.summary.lines,
            percent: linePercent(file.summary.lines),
          };
          return failure;
        })
        .filter((file) => file.percent < PER_FILE_FLOOR);
      return returnValue;
    },
    prepareUiReport: () => {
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
    /** @returns {readonly CoverageFile[]} */
    readFiles: () => {
      const summary = /** @type {unknown} */ (
        JSON.parse(readFileSync(REPORT_PATH, "utf8"))
      );
      return reportFiles(summary);
    },
    /** @returns {CoverageStamp | undefined} */
    readStamp: () => {
      if (!existsSync(STAMP_PATH)) {
        reportStatusError(
          "UI coverage: no stamp for this worktree. Run pnpm test:editor:ui:cov.",
        );
        return void 0;
      }
      const parsed = /** @type {unknown} */ (
          JSON.parse(readFileSync(STAMP_PATH, "utf8"))
        ),
        stamp = stampFrom(parsed);
      if (stamp === undefined) {
        reportStatusError("UI coverage: stamp is malformed.");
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
      console.log("TypeScript UI line coverage (editor_ui_react)");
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
    @param {unknown} summary
    @returns {readonly CoverageFile[]}
    */
    reportFiles: (summary) => {
      if (!isRecord(summary)) {
        return [];
      }
      /** @type {CoverageFile[]} */
      const files = [];
      for (const [filename, entry] of Object.entries(summary)) {
        if (
          filename !== "total" &&
          isRecord(entry) &&
          isRecord(entry.lines) &&
          typeof entry.lines.total === "number" &&
          typeof entry.lines.covered === "number" &&
          normalizePath(filename).includes("/apps/editor/ui-react/")
        ) {
          files.push({
            filename,
            summary: {
              lines: {
                count: entry.lines.total,
                covered: entry.lines.covered,
              },
            },
          });
        }
      }
      return files;
    },
    reportMissingReport: () => {
      removeStamp();
      console.error(
        `UI coverage: report missing at ${relative(ROOT, REPORT_PATH)}.`,
      );
      process.exitCode = 1;
    },
    reportMissingVitest: () => {
      console.error("UI coverage: vitest is not installed; run pnpm install.");
      process.exitCode = 1;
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
    runSuite: () => {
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
          "UI coverage: stamp is stale. UI files changed since the last green " +
            "run. Run pnpm test:editor:ui:cov.",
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
    // The stamp answers one question: did the last green run measure this tree?
    // Hash the working tree, not the index, because that is what Vitest read.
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
