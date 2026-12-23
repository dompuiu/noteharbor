// Apply, list, and describe gate-drill cases.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import CASES from "./gate-drill-cases.js";
import gateDrillPaths from "./gate-drill-paths.js";
import gateDrillState from "./gate-drill-state.js";
import nodePath from "node:path";

/** @typedef {import("./gate-drill-model.js").DrillCase} DrillCase */

const { ROOT } = gateDrillPaths,
  { exit, git, requireCleanTree, requireHooks, requireNoState, writeState } =
    gateDrillState,
  { join } = nodePath,
  {
    apply,
    applyItem,
    applyMutation,
    commitOutcome,
    findCase,
    list,
    mutateItem,
    printApplied,
    requireChanged,
    requireDependencies,
    stageApplied,
    usage,
  } = {
    /**
    @param {string} name
    @returns {void}
    */
    apply: (name) => {
      const item = findCase(name);
      requireNoState();
      requireHooks();
      requireCleanTree();
      requireDependencies(item);
      applyItem(item);
    },
    /**
    @param {DrillCase} item
    @returns {void}
    */
    applyItem: (item) => {
      const mutated = mutateItem(item);
      stageApplied(item, mutated);
      printApplied(item);
    },
    /**
    @param {DrillCase} item
    @param {string} source
    @returns {string}
    */
    applyMutation: (item, source) => {
      try {
        return item.mutate(source);
      } catch (error) {
        let message = String(error);
        if (
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ) {
          ({ message } = error);
        }
        console.error(`gate-drill: ${item.file} moved: ${message}`);
        console.error("Update the case anchors in scripts/gate-drill.js.");
        throw exit(1);
      }
    },
    /**
    @param {DrillCase} item
    @returns {string}
    */
    commitOutcome: (item) => {
      if (item.expected === "pass") {
        return "expected to commit";
      }
      return "must refuse";
    },
    /**
    @param {string} name
    @returns {DrillCase}
    */
    findCase: (name) => {
      const item = CASES.find((candidate) => candidate.name === name);
      if (!item) {
        console.error(`gate-drill: unknown case '${name}'.`);
        console.error("Run without an argument to list the cases.");
        throw exit(2);
      }
      return item;
    },
    list: () => {
      const width = Math.max(...CASES.map(({ name }) => name.length)),
        caseLabel = "case".padEnd(width + 2);
      console.log(`${caseLabel}gate`);
      for (const item of CASES) {
        console.log(
          `${item.name.padEnd(width + 2)}${item.expect.replace("pre-commit: ", "")}`,
        );
      }
      console.log("\nApply one with `node scripts/gate-drill.js <case>`.");
    },
    /**
    @param {DrillCase} item
    @returns {{ path: string, source: string, next: string }}
    */
    mutateItem: (item) => {
      const path = join(ROOT, item.file),
        source = readFileSync(path, "utf8"),
        next = applyMutation(item, source);
      requireChanged(source, next);
      return { next, path, source };
    },
    /**
    @param {DrillCase} item
    @returns {void}
    */
    printApplied: (item) => {
      console.log(`gate-drill: applied ${item.name} to ${item.file}`);
      console.log(`  breaks:  ${item.breaks}`);
      console.log(`  expect:  ${item.expect}`);
      console.log(`  commit:  git commit -m drill    (${commitOutcome(item)})`);
      console.log("  restore: node scripts/gate-drill.js reset");
    },
    /**
    @param {string} source
    @param {string} next
    @returns {void}
    */
    requireChanged: (source, next) => {
      if (next !== source) {
        return;
      }

      console.error(
        "gate-drill: the case changed nothing; the anchor is stale.",
      );
      throw exit(1);
    },
    /**
    @param {DrillCase} item
    @returns {void}
    */
    requireDependencies: (item) => {
      if (item.deps === undefined || existsSync(join(ROOT, item.deps))) {
        return;
      }
      console.error(
        `gate-drill: ${item.name} needs ${item.deps}; ${
          item.install ?? "run `pnpm install` first."
        }`,
      );
      throw exit(1);
    },
    /**
    @param {DrillCase} item
    @param {{ readonly path: string, readonly source: string, readonly next: string }} mutated
    @returns {void}
    */
    stageApplied: (item, { path, source, next }) => {
      writeState({
        case: item.name,
        file: item.file,
        head: git(["rev-parse", "HEAD"]),
        original: source,
      });
      writeFileSync(path, next);
      git(["add", "--", item.file]);
    },
    usage: () => {
      console.log(`usage: node scripts/gate-drill.js [case|reset]
       node scripts/gate-drill.js --list

Cases break one gate each; apply one, try to commit, then reset.`);
    },
  },
  moduleExports = {
    apply,
    applyItem,
    applyMutation,
    commitOutcome,
    findCase,
    list,
    mutateItem,
    printApplied,
    requireChanged,
    requireDependencies,
    stageApplied,
    usage,
  };

export default moduleExports;
