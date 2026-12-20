// Read `.oxfmtrc.json` for the scripts that call Oxfmt's Node API.
//
// Oxfmt's API formats text with the options passed in; it does not discover
// Configuration files or apply `ignorePatterns`, so both are handled here.
import { readFileSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import ignore from "ignore";

const OXFMT_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".json",
  ".jsonc",
  ".json5",
  ".css",
  ".scss",
  ".less",
  ".graphql",
  ".gql",
  ".yaml",
  ".yml",
  ".md",
  ".markdown",
  ".mdx",
  ".toml",
  ".html",
  ".htm",
  ".vue",
  ".astro",
  ".handlebars",
  ".hbs",
]);

/**
 * @param {string} file
 * @returns {boolean}
 */
export function isOxfmtSupported(file) {
  return OXFMT_EXTENSIONS.has(extname(file).toLowerCase());
}

/**
 * @param {string} root
 * @returns {{ options: import("oxfmt").FormatConfig, isIgnored: (file: string) => boolean }}
 */
export function readOxfmtConfig(root) {
  let raw;
  try {
    raw = readFileSync(join(root, ".oxfmtrc.json"), "utf8");
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code !== "ENOENT") {
      throw error;
    }
    raw = "{}";
  }

  const { ignorePatterns = [], ...options } = JSON.parse(raw);
  if (
    !Array.isArray(ignorePatterns) ||
    ignorePatterns.some((pattern) => typeof pattern !== "string")
  ) {
    throw new Error(
      "ignorePatterns in .oxfmtrc.json must be an array of strings.",
    );
  }
  {
    const matcher = ignore().add(ignorePatterns);

    return {
      isIgnored(file) {
        const rel = relative(root, resolve(root, file)).split(sep).join("/");
        if (rel === "" || rel === ".." || rel.startsWith("../")) {
          return false;
        }
        return matcher.ignores(rel);
      },
      options,
    };
  }
}
