// Read, write, and invalidate Rust coverage stamps and baseline records.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import checkCovConfig from "./check-cov-config.js";
import checkCovHelpers from "./check-cov-helpers.js";
import checkCovReport from "./check-cov-report.js";
import checkCovValues from "./check-cov-values.js";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import nodePath from "node:path";

/** @typedef {import("./check-cov-config.js").CoverageRow} CoverageRow */
/** @typedef {import("./check-cov-config.js").CoverageStamp} CoverageStamp */

const { BASELINE_PATH, KEY_PATHS, ROOT, STAMP_PATH } = checkCovConfig,
  { numberRecord, stampFrom } = checkCovHelpers,
  { reportStatusError } = checkCovReport,
  { baselineChangeLabel, round1 } = checkCovValues,
  { dirname, join, relative } = nodePath,
  {
    createStamp,
    hashPaths,
    readBaseline,
    readStamp,
    removeStamp,
    treeKey,
    updateBaseline,
    writeBaseline,
    writeStamp,
  } = {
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
    @param {readonly string[]} paths
    @returns {string}
    */
    hashPaths: (paths) => {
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
        paths = list.split("\0").filter(Boolean);
      paths.sort((left, right) => Number(left > right) - Number(left < right));
      return hashPaths(paths);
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
  moduleExports = {
    createStamp,
    readBaseline,
    readStamp,
    removeStamp,
    treeKey,
    updateBaseline,
    writeBaseline,
    writeStamp,
  };

export default moduleExports;
