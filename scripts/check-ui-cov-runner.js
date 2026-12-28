// Run the instrumented UI suite, prepare reports, and drive coverage checks.
import { existsSync, readFileSync, rmSync } from "node:fs";
import checkUiCovConfig from "./check-ui-cov-config.js";
import checkUiCovHelpers from "./check-ui-cov-helpers.js";
import checkUiCovReport from "./check-ui-cov-report.js";
import checkUiCovStamp from "./check-ui-cov-stamp.js";
import { execFileSync } from "node:child_process";

/** @typedef {import("./check-ui-cov-config.js").CoverageFile} CoverageFile */
/** @typedef {import("./check-ui-cov-config.js").CoverageRow} CoverageRow */

const {
    REPORT_DIR,
    REPORT_PATH,
    ROOT,
    SOURCE_PATH_MARKER,
    STAMP_PATH,
    UI_ROOT,
    join,
    relative,
  } = checkUiCovConfig,
  { buildRows, isRecord, normalizePath } = checkUiCovHelpers,
  { report } = checkUiCovReport,
  { readBaseline, removeStamp, updateBaseline, writeStamp } = checkUiCovStamp,
  {
    clean,
    coverageFileFromEntry,
    doesHandleFailure,
    isCoverageEntry,
    loadUiCoverage,
    markSuiteFailed,
    prepareUiReport,
    readFiles,
    reportCoverageFailure,
    reportFiles,
    reportMissingReport,
    reportMissingVitest,
    run,
    runSuite,
  } = {
    clean: () => {
      rmSync(STAMP_PATH, { force: true });
      rmSync(REPORT_DIR, { force: true, recursive: true });
      console.log("UI coverage report and stamp removed.");
    },
    /**
    @param {string} filename
    @param {{ readonly lines: { readonly covered: number, readonly total: number } }} entry
    @returns {CoverageFile}
    */
    coverageFileFromEntry: (filename, entry) => {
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
    @param {string} filename
    @param {unknown} entry
    @returns {entry is { readonly lines: { readonly covered: number, readonly total: number } }}
    */
    isCoverageEntry: (filename, entry) => {
      const hasLines =
        isRecord(entry) &&
        isRecord(entry.lines) &&
        typeof entry.lines.total === "number" &&
        typeof entry.lines.covered === "number";
      return (
        filename !== "total" &&
        hasLines &&
        normalizePath(filename).includes(SOURCE_PATH_MARKER)
      );
    },
    /** @returns {{ files: readonly CoverageFile[], rows: readonly CoverageRow[] }} */
    loadUiCoverage: () => {
      const files = readFiles(),
        rows = buildRows(files, readBaseline());
      return { files, rows };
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
    /** @returns {readonly CoverageFile[]} */
    readFiles: () => {
      const summary = /** @type {unknown} */ (
        JSON.parse(readFileSync(REPORT_PATH, "utf8"))
      );
      return reportFiles(summary);
    },
    /** @param {number} failed */
    reportCoverageFailure: (failed) => {
      removeStamp();
      console.error(`${failed} coverage check(s) failed.`);
      process.exitCode = 1;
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
        if (isCoverageEntry(filename, entry)) {
          files.push(coverageFileFromEntry(filename, entry));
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
  },
  moduleExports = {
    clean,
    doesHandleFailure,
    loadUiCoverage,
    markSuiteFailed,
    prepareUiReport,
    readFiles,
    reportCoverageFailure,
    reportFiles,
    reportMissingReport,
    reportMissingVitest,
    run,
    runSuite,
  };

export default moduleExports;
