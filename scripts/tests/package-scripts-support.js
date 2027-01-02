// Shared reader for the package.json scripts in the script test suites.
import nodePath from "node:path";
import { readFileSync } from "node:fs";

const { resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, "../.."),
  { isPackageWithScripts, readScripts, recordScripts } = {
    /**
    @param {unknown} value
    @returns {value is { readonly scripts: Record<string, unknown> }}
    */
    isPackageWithScripts: (value) => {
      const hasScripts =
        typeof value === "object" &&
        value !== null &&
        "scripts" in value &&
        typeof value.scripts === "object" &&
        value.scripts !== null;
      return hasScripts;
    },
    /** @returns {Record<string, string>} */
    readScripts: () => {
      const parsed = /** @type {unknown} */ (
        JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8"))
      );
      if (!isPackageWithScripts(parsed)) {
        throw new TypeError("package.json has no scripts object");
      }
      return recordScripts(parsed.scripts);
    },
    /**
    @param {Readonly<Record<string, unknown>>} entries
    @returns {Record<string, string>}
    */
    recordScripts: (entries) => {
      /** @type {Record<string, string>} */
      const scripts = {};
      for (const [name, command] of Object.entries(entries)) {
        if (typeof command !== "string") {
          throw new TypeError(`package.json script ${name} is not a string`);
        }
        scripts[name] = command;
      }
      return scripts;
    },
  },
  moduleExports = { readScripts };

export default moduleExports;
