// Read `.oxfmtrc.json` for the scripts that call Oxfmt's Node API.
//
// Oxfmt's API formats text with the options passed in; it does not discover
// Configuration files or apply `ignorePatterns`, so both are handled here.
import ignore from "ignore";
import nodePath from "node:path";
import { readFileSync } from "node:fs";

const functions = {
    /**
    @param {string} file
    @returns {boolean}
    */
    isOxfmtSupported: function isOxfmtSupported(file) {
      return OXFMT_EXTENSIONS.has(extname(file).toLowerCase());
    },
    /**
    @param {unknown} value
    @returns {string[]}
    */
    parseIgnorePatterns: function parseIgnorePatterns(value) {
      if (
        !Array.isArray(value) ||
        value.some((pattern) => typeof pattern !== "string")
      ) {
        throw new Error(
          "ignorePatterns in .oxfmtrc.json must be an array of strings.",
        );
      }
      return /** @type {string[]} */ (value);
    },
    /**
    @param {string} root
    @returns {string}
    */
    readConfigText: function readConfigText(root) {
      try {
        return readFileSync(join(root, ".oxfmtrc.json"), "utf8");
      } catch (error) {
        if (/** @type {NodeJS.ErrnoException} */ (error).code !== "ENOENT") {
          throw error;
        }
        return "{}";
      }
    },
    /**
    @param {string} root
    @returns {{ options: import("oxfmt").FormatConfig, isIgnored: (file: string) => boolean }}
    */
    readOxfmtConfig: function readOxfmtConfig(root) {
      const { ignorePatterns = [], ...options } = JSON.parse(
          readConfigText(root),
        ),
        patterns = parseIgnorePatterns(ignorePatterns),
        matcher = ignore().add(patterns);
      return {
        isIgnored(file) {
          const related = relative(root, resolve(root, file))
            .split(sep)
            .join("/");
          if (related === "" || related === ".." || related.startsWith("../")) {
            return false;
          }
          return matcher.ignores(related);
        },
        options,
      };
    },
  },
  { isOxfmtSupported, parseIgnorePatterns, readConfigText, readOxfmtConfig } =
    functions,
  { extname, join, relative, resolve, sep } = nodePath,
  OXFMT_EXTENSIONS = new Set([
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
  ]),
  moduleExports = {
    isOxfmtSupported,
    readOxfmtConfig,
  };

export default moduleExports;
