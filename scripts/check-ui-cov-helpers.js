// Compute UI coverage rows, percentages, statuses, and per-file failures.
import checkUiCovConfig from "./check-ui-cov-config.js";
import checkUiCovValues from "./check-ui-cov-values.js";
import { readFileSync } from "node:fs";

/** @typedef {import("./check-ui-cov-config.js").CoverageFile} CoverageFile */
/** @typedef {import("./check-ui-cov-config.js").Exemption} Exemption */
/** @typedef {import("./check-ui-cov-config.js").CoverageRow} CoverageRow */
/** @typedef {import("./check-ui-cov-config.js").CoverageRowInput} CoverageRowInput */
/** @typedef {import("./check-ui-cov-config.js").FileFailure} FileFailure */
/** @typedef {import("./check-ui-cov-config.js").CoverageStamp} CoverageStamp */
/** @typedef {import("./check-ui-cov-config.js").LineCounts} LineCounts */

const {
    DIRECTORIES,
    EXEMPTIONS,
    OVERALL_FLOOR,
    PER_FILE_FLOOR,
    PER_FILE_MIN_LINES,
    SHORT_FILE_PATTERN,
  } = checkUiCovConfig,
  { baselineValue, linePercent } = checkUiCovValues,
  {
    buildRows,
    coverageRow,
    fileLineCount,
    hasSuffix,
    isExempt,
    isRecord,
    missingExemptions,
    normalizePath,
    numberRecord,
    perFileFailures,
    stampFrom,
    sumLines,
  } = {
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
            filename: normalizePath(file.filename).replace(
              SHORT_FILE_PATTERN,
              "",
            ),
            ...file.summary.lines,
            percent: linePercent(file.summary.lines),
          };
          return failure;
        })
        .filter((file) => file.percent < PER_FILE_FLOOR);
      return returnValue;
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
  },
  moduleExports = {
    buildRows,
    coverageRow,
    fileLineCount,
    hasSuffix,
    isExempt,
    isRecord,
    missingExemptions,
    normalizePath,
    numberRecord,
    perFileFailures,
    stampFrom,
    sumLines,
  };

export default moduleExports;
