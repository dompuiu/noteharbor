// Reject new lint-disable comments in the Solid editor UI.
//
// The checked-in baseline records existing suppressions by file and rule.
// `--update` lowers it after removals and still rejects additions.
import { existsSync, globSync, readFileSync, writeFileSync } from "node:fs";
import lintSuppressions from "./lint-suppressions.js";
import nodePath from "node:path";

const { compare, count, format } = lintSuppressions,
  repositoryRoot = nodePath.resolve(import.meta.dirname, ".."),
  targetDirectory = nodePath.join(repositoryRoot, "apps/editor/ui-solid"),
  baselineFile = nodePath.join(
    repositoryRoot,
    "scripts/lint-suppressions-solid.json",
  ),
  update = process.argv.includes("--update"),
  { readBaseline, readSources, reportAdditions, reportStale, writeBaseline } = {
    /** @returns {import("./lint-suppressions.js").SuppressionCounts} */
    readBaseline: () => {
      if (!existsSync(baselineFile)) {
        return {};
      }
      return /** @type {import("./lint-suppressions.js").SuppressionCounts} */ (
        JSON.parse(readFileSync(baselineFile, "utf8"))
      );
    },
    /** @returns {readonly (readonly [string, string])[]} */
    readSources: () => {
      const paths = globSync("**/*.{ts,tsx}", {
        cwd: targetDirectory,
        exclude: ["node_modules/**", "dist/**"],
      }).toSorted((first, second) => first.localeCompare(second));
      return paths.map((path) => {
        const fullPath = nodePath.join(targetDirectory, path),
          file = nodePath
            .relative(repositoryRoot, fullPath)
            .split("\\")
            .join("/");
        return /** @type {const} */ ([file, readFileSync(fullPath, "utf8")]);
      });
    },
    /**
    @param {readonly import("./lint-suppressions.js").SuppressionChange[]} changes
    @returns {void}
    */
    reportAdditions: (changes) => {
      for (const { file, rule } of changes) {
        console.error(
          `check-lint-suppressions: new suppression ${rule} in ${file}`,
        );
      }
      process.exitCode = 1;
    },
    /**
    @param {readonly import("./lint-suppressions.js").SuppressionChange[]} changes
    @returns {void}
    */
    reportStale: (changes) => {
      const stale = changes.filter(
        (change) => change.current < change.baseline,
      );
      if (stale.length === 0) {
        return;
      }
      console.error(
        `check-lint-suppressions: baseline has ${stale.length} stale entries. ` +
          "Run node scripts/check-lint-suppressions.js --update to tighten it.",
      );
      process.exitCode = 1;
    },
    /**
    @param {import("./lint-suppressions.js").SuppressionCounts} counts
    @param {string} message
    @returns {void}
    */
    writeBaseline: (counts, message) => {
      writeFileSync(baselineFile, format(counts));
      console.log(`check-lint-suppressions: ${message}`);
    },
  },
  current = count(readSources()),
  baselineExists = existsSync(baselineFile);

if (baselineExists) {
  const baseline = readBaseline(),
    changes = compare(current, baseline),
    additions = changes.filter((change) => change.current > change.baseline);
  if (additions.length > 0) {
    reportAdditions(additions);
  } else if (update) {
    if (changes.length > 0) {
      writeBaseline(
        current,
        `baseline tightened by ${changes.length} entries.`,
      );
    }
  } else {
    reportStale(changes);
  }
} else if (update) {
  writeBaseline(current, "baseline created.");
} else {
  console.error(
    "check-lint-suppressions: baseline is missing. Run node scripts/check-lint-suppressions.js --update.",
  );
  process.exitCode = 1;
}
