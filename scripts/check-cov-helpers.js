// Compute Rust coverage rows, percentages, statuses, and per-file failures.
import { existsSync, readFileSync } from "node:fs";
import checkCovConfig from "./check-cov-config.js";
import checkCovValues from "./check-cov-values.js";
import nodePath from "node:path";

/** @typedef {import("./check-cov-config.js").CoverageFile} CoverageFile */
/** @typedef {import("./check-cov-config.js").Exemption} Exemption */
/** @typedef {import("./check-cov-config.js").CoverageRow} CoverageRow */
/** @typedef {import("./check-cov-config.js").CoverageRowInput} CoverageRowInput */
/** @typedef {import("./check-cov-config.js").FileFailure} FileFailure */
/** @typedef {import("./check-cov-config.js").ModuleFile} ModuleFile */
/** @typedef {import("./check-cov-config.js").CoverageStamp} CoverageStamp */
/** @typedef {import("./check-cov-config.js").LineCounts} LineCounts */

const {
    EXEMPTIONS,
    MODULES,
    OVERALL_FLOOR,
    PER_FILE_FLOOR,
    PER_FILE_MIN_LINES,
  } = checkCovConfig,
  { baselineValue, linePercent } = checkCovValues,
  { join } = nodePath,
  {
    accumulateModules,
    buildRows,
    coverageRow,
    fileLineCount,
    hasSuffix,
    isExempt,
    isRecord,
    mergeModuleFile,
    missingExemptions,
    moduleFailure,
    modulePath,
    normalizePath,
    numberRecord,
    perFileFailures,
    stampFrom,
    sumLines,
    testOwnerPath,
  } = {
    /**
    @param {readonly CoverageFile[]} files
    @returns {Map<string, ModuleFile>}
    */
    accumulateModules: (files) => {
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
        modules.set(filename, mergeModuleFile(entry, file));
      }
      return modules;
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
    @param {ModuleFile} entry
    @param {CoverageFile} file
    @returns {ModuleFile}
    */
    mergeModuleFile: (entry, file) => {
      const returnValue = {
        count: entry.count + file.summary.lines.count,
        covered: entry.covered + file.summary.lines.covered,
        filename: entry.filename,
        sourceLines: entry.sourceLines + fileLineCount(file),
      };
      return returnValue;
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
    @param {ModuleFile} file
    @returns {FileFailure}
    */
    moduleFailure: (file) => {
      /** @type {FileFailure} */
      const returnValue = {
        count: file.count,
        covered: file.covered,
        filename: file.filename.replace(/.*server-rust\//, ""),
        percent: linePercent(file),
      };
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
      const failures = accumulateModules(files)
        .values()
        .filter((file) => file.sourceLines > PER_FILE_MIN_LINES)
        .map((file) => moduleFailure(file))
        .filter((file) => file.percent < PER_FILE_FLOOR)
        .toArray();
      return failures;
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
  },
  moduleExports = {
    buildRows,
    coverageRow,
    fileLineCount,
    hasSuffix,
    isExempt,
    isRecord,
    missingExemptions,
    modulePath,
    normalizePath,
    numberRecord,
    perFileFailures,
    stampFrom,
    sumLines,
    testOwnerPath,
  };

export default moduleExports;
