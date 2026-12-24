// Run Rust coverage measurement, parse the report, and clean artifacts.
import cargoCache from "./cargo-cache.js";
import checkCovConfig from "./check-cov-config.js";
import checkCovHelpers from "./check-cov-helpers.js";
import checkCovStamp from "./check-cov-stamp.js";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

/** @typedef {import("./check-cov-config.js").CoverageFile} CoverageFile */

const { cargoEnvironment, cleanWorkspaceMembers } = cargoCache,
  { COVERAGE_TARGET_PATH, LLVM_TARGET_PATH, PACKAGE, STAMP_PATH } =
    checkCovConfig,
  { isRecord, normalizePath } = checkCovHelpers,
  { removeStamp } = checkCovStamp,
  {
    cargo,
    clean,
    collectCoverageFiles,
    coverageEnvironment,
    coverageFile,
    coverageFiles,
    isLineSummary,
    measureReport,
    readCoverageReport,
    reportFiles,
  } = {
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
      if (!isLineSummary(lines)) {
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
    @param {unknown} lines
    @returns {lines is { readonly count: number, readonly covered: number }}
    */
    isLineSummary: (lines) => {
      const hasCounts =
        isRecord(lines) &&
        typeof lines.count === "number" &&
        typeof lines.covered === "number";
      return hasCounts;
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
    /** @returns {string} */
    readCoverageReport: () => {
      try {
        return measureReport();
      } catch (error) {
        removeStamp();
        throw error;
      }
    },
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
  },
  moduleExports = {
    cargo,
    clean,
    collectCoverageFiles,
    coverageEnvironment,
    coverageFile,
    coverageFiles,
    measureReport,
    readCoverageReport,
    reportFiles,
  };

export default moduleExports;
