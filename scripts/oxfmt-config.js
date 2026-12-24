// Read `.oxfmtrc.json` for the scripts that call Oxfmt's Node API.
//
// Oxfmt's API formats text with the options passed in; it does not discover
// Configuration files or apply `ignorePatterns`, so both are handled here.
import ignore from "ignore";
import nodePath from "node:path";
import { readFileSync } from "node:fs";

const { extname, join, relative, resolve, sep } = nodePath,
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
  {
    isConfigObject,
    isOxfmtSupported,
    parseConfigObject,
    parseIgnorePatterns,
    readConfigText,
    readOxfmtConfig,
  } = {
    /**
    @param {unknown} value
    @returns {value is { readonly ignorePatterns?: unknown } & import("oxfmt").FormatConfig}
    */
    isConfigObject: (value) => typeof value === "object" && value !== null,
    /**
    @param {string} file
    @returns {boolean}
    */
    isOxfmtSupported: (file) =>
      OXFMT_EXTENSIONS.has(extname(file).toLowerCase()),
    /**
    @param {string} root
    @returns {{ readonly matcher: { readonly ignores: (path: string) => boolean }, readonly options: import("oxfmt").FormatConfig }}
    */
    parseConfigObject: (root) => {
      const raw = /** @type {unknown} */ (JSON.parse(readConfigText(root)));
      if (!isConfigObject(raw)) {
        throw new TypeError(".oxfmtrc.json must contain an object.");
      }
      {
        const { ignorePatterns = [], ...options } = raw;
        return {
          matcher: ignore().add(parseIgnorePatterns(ignorePatterns)),
          options,
        };
      }
    },
    /**
    @param {unknown} value
    @returns {string[]}
    */
    parseIgnorePatterns: (value) => {
      if (!Array.isArray(value)) {
        throw new TypeError(
          "ignorePatterns in .oxfmtrc.json must be an array of strings.",
        );
      }
      /** @type {string[]} */
      const patterns = [];
      for (const entry of /** @type {readonly unknown[]} */ (value)) {
        if (typeof entry !== "string") {
          throw new TypeError(
            "ignorePatterns in .oxfmtrc.json must be an array of strings.",
          );
        }
        patterns.push(entry);
      }
      return patterns;
    },
    /**
    @param {string} root
    @returns {string}
    */
    readConfigText: (root) => {
      try {
        return readFileSync(join(root, ".oxfmtrc.json"), "utf8");
      } catch (error) {
        let code = "";
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          typeof error.code === "string"
        ) {
          ({ code } = error);
        }
        if (code !== "ENOENT") {
          throw error;
        }
        return "{}";
      }
    },
    /**
    @param {string} root
    @returns {{ options: import("oxfmt").FormatConfig, isIgnored: (file: string) => boolean }}
    */
    readOxfmtConfig: (root) => {
      const { matcher, options } = parseConfigObject(root);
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
  moduleExports = {
    isOxfmtSupported,
    readOxfmtConfig,
  };

export default moduleExports;
