// List every lint-disable directive in the Solid editor UI by file.
import { globSync, readFileSync } from "node:fs";
import lintSuppressions from "./lint-suppressions.js";
import nodePath from "node:path";

const { directives } = lintSuppressions,
  repositoryRoot = nodePath.resolve(import.meta.dirname, ".."),
  targetDirectory = nodePath.join(repositoryRoot, "apps/editor/ui-solid"),
  { collect, parseLimit, readSources } = {
    /**
    @param {readonly (readonly [string, string])[]} files
    @returns {{ readonly entries: readonly { readonly directives: readonly import("./lint-suppressions.js").SuppressionDirective[], readonly file: string }[], readonly total: number }}
    */
    collect: (files) => {
      const entries = [];
      let total = 0;
      for (const [file, source] of files) {
        const found = directives(file, source);
        entries.push({ directives: found, file });
        total += found.length;
      }
      return {
        entries: entries.filter(
          (
            /** @type {Readonly<{ readonly directives: readonly import("./lint-suppressions.js").SuppressionDirective[], readonly file: string }>} */
            entry,
          ) => entry.directives.length > 0,
        ),
        total,
      };
    },
    /**
    @param {string | undefined} value
    @returns {number}
    */
    parseLimit: (value) => {
      if (value === undefined) {
        return Number.MAX_SAFE_INTEGER;
      }
      if (/^[1-9]\d*$/.test(value)) {
        const limit = Number(value);
        if (Number.isSafeInteger(limit)) {
          return limit;
        }
      }
      throw new Error(
        "Usage: node scripts/list-ui-solid-suppressions.js [positive-count]",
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
  },
  { entries: allEntries, total } = collect(readSources()),
  limit = parseLimit(process.argv[2]),
  entries = allEntries.slice(0, limit);

for (const entry of entries) {
  console.log(entry.file);
  for (const item of entry.directives) {
    console.log(`  L${item.line}  ${item.directive}  ${item.rules.join(", ")}`);
  }
}

console.log(
  `\n${entries.length} of ${allEntries.length} files, ${total} directives total`,
);
