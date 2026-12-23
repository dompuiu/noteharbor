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
import checkCovCoverage from "./check-cov-coverage.js";
import checkCovHelpers from "./check-cov-helpers.js";
import checkCovReport from "./check-cov-report.js";
import checkCovStamp from "./check-cov-stamp.js";

const { clean, coverageFiles, readCoverageReport } = checkCovCoverage,
  { buildRows } = checkCovHelpers,
  { report, logStampStatus, reportStatusError } = checkCovReport,
  {
    readBaseline,
    readStamp,
    removeStamp,
    treeKey,
    updateBaseline,
    writeStamp,
  } = checkCovStamp,
  /** @typedef {import("./check-cov-config.js").CoverageFile} CoverageFile */
  /** @typedef {import("./check-cov-config.js").CoverageRow} CoverageRow */
  { loadCoverage, reportCoverageFailure, run, status } = {
    /**
    @param {string} reportJson
    @returns {{ files: readonly CoverageFile[], rows: readonly CoverageRow[] }}
    */
    loadCoverage: (reportJson) => {
      const files = coverageFiles(reportJson),
        rows = buildRows(files, readBaseline());
      return { files, rows };
    },
    /** @param {number} failed */
    reportCoverageFailure: (failed) => {
      removeStamp();
      console.error(`${failed} coverage check(s) failed.`);
      process.exitCode = 1;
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
