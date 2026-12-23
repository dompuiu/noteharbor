// Compute UI coverage percentages, baseline labels, and row statuses.
import checkUiCovConfig from "./check-ui-cov-config.js";

/** @typedef {import("./check-ui-cov-config.js").CoverageRow} CoverageRow */
/** @typedef {import("./check-ui-cov-config.js").RowOutcome} RowOutcome */
/** @typedef {import("./check-ui-cov-config.js").LineCounts} LineCounts */

const {
    DECIMAL_ROUNDING_SCALE,
    PERCENT_SCALE,
    RATCHET_EPSILON,
    RATCHET_TOLERANCE,
  } = checkUiCovConfig,
  {
    baselineChangeLabel,
    baselineLabel,
    baselineValue,
    failedRowCount,
    linePercent,
    ratchetFailuresFrom,
    round1,
    rowStatus,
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
    @param {readonly RowOutcome[]} outcomes
    @returns {readonly (CoverageRow & { readonly drop: number })[]}
    */
    ratchetFailuresFrom: (outcomes) => {
      const returnValue = outcomes
        .filter(({ ratchetOk }) => !ratchetOk)
        .map(({ drop, row }) => ({ ...row, drop }));
      return returnValue;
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
  },
  moduleExports = {
    baselineChangeLabel,
    baselineLabel,
    baselineValue,
    failedRowCount,
    linePercent,
    ratchetFailuresFrom,
    round1,
    rowStatus,
  };

export default moduleExports;
