// Print UI coverage rows, exemptions, per-file failures, and ratchet regressions.
import checkUiCovConfig from "./check-ui-cov-config.js";
import checkUiCovHelpers from "./check-ui-cov-helpers.js";
import checkUiCovValues from "./check-ui-cov-values.js";

/** @typedef {import("./check-ui-cov-config.js").CoverageFile} CoverageFile */
/** @typedef {import("./check-ui-cov-config.js").CoverageRow} CoverageRow */
/** @typedef {import("./check-ui-cov-config.js").Exemption} Exemption */
/** @typedef {import("./check-ui-cov-config.js").RowOutcome} RowOutcome */
/** @typedef {import("./check-ui-cov-config.js").CoverageStamp} CoverageStamp */

const {
    EXEMPTIONS,
    LABEL,
    METRIC_NAME_WIDTH,
    METRIC_PERCENT_WIDTH,
    PER_FILE_FLOOR,
    PER_FILE_MIN_LINES,
    RATCHET_TOLERANCE,
  } = checkUiCovConfig,
  { missingExemptions, perFileFailures } = checkUiCovHelpers,
  { baselineLabel, failedRowCount, ratchetFailuresFrom, rowStatus } =
    checkUiCovValues,
  {
    logExemptions,
    logRow,
    logRows,
    logStampStatus,
    logUnmatchedExemptions,
    report,
    reportExemptions,
    reportPerFileFailures,
    reportRatchetFailures,
    reportRows,
    reportStatusError,
  } = {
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
        `UI coverage (${LABEL}): green for this tree (${rows.join(", ")}) at ${stamp.at}`,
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
    /**
    @param {readonly CoverageRow[]} rows
    @param {readonly CoverageFile[]} files
    @returns {number}
    */
    report: (rows, files) => {
      console.log(`TypeScript UI line coverage (${LABEL})`);
      const { failed, ratchetFailures } = reportRows(rows);
      reportRatchetFailures(ratchetFailures);
      return failed + reportPerFileFailures(files) + reportExemptions(files);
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
  },
  moduleExports = {
    logExemptions,
    logRow,
    logRows,
    logStampStatus,
    logUnmatchedExemptions,
    report,
    reportExemptions,
    reportPerFileFailures,
    reportRatchetFailures,
    reportRows,
    reportStatusError,
  };

export default moduleExports;
