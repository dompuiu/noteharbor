// Load Oxfmt and format individual staged or explicit files.
import { readFileSync } from "node:fs";

/** @typedef {{ readonly error: (message: string) => void, readonly log: (message: string) => void }} Logger */
/** @typedef {{ readonly file: string, readonly formatted: string, readonly path: string }} Write */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly log: Logger }} PrepareContext */

const loadOxfmt = async () => {
    try {
      return await import("oxfmt");
    } catch {
      console.error("format-staged: oxfmt is not installed; run pnpm install.");
      return void 0;
    }
  },
  oxfmt = await loadOxfmt(),
  isOxfmtMissing = oxfmt === undefined,
  {
    attemptFormat,
    formatErrorMessage,
    formatFailureMessages,
    formatSource,
    logFormatFailure,
    prepareFile,
  } = {
    /**
    @param {Readonly<typeof import("oxfmt")>} formatter
    @param {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly path: string, readonly source: string }} request
    @returns {Promise<{ readonly error: unknown } | { readonly result: { readonly code: string, readonly errors: readonly { readonly codeframe?: string | null, readonly message: string }[] } }>}
    */
    attemptFormat: async (formatter, { getOptions, path, source }) => {
      try {
        return { result: await formatter.format(path, source, getOptions()) };
      } catch (error) {
        return { error };
      }
    },
    /**
    @param {unknown} error
    @returns {string}
    */
    formatErrorMessage: (error) => {
      if (typeof error === "object" && error !== null && "message" in error) {
        const { message } = error;
        if (typeof message === "string") {
          return message;
        }
        if (
          typeof message === "number" ||
          typeof message === "boolean" ||
          typeof message === "bigint"
        ) {
          return String(message);
        }
      }
      return String(error);
    },
    /**
    @param {readonly { readonly codeframe?: string | null, readonly message: string }[]} errors
    @returns {string[]}
    */
    formatFailureMessages: (errors) => {
      const messages = Array.from(
        errors,
        /** @param {{ readonly codeframe?: string | null, readonly message: string }} error */ (
          error,
        ) => error.codeframe ?? error.message,
      );
      return messages;
    },
    /**
    @param {string} path
    @param {string} source
    @param {() => import("oxfmt").FormatConfig} getOptions
    @returns {Promise<   | { code: string, ok: true }   | { messages: string[], ok: false } >}
    */
    formatSource: async (path, source, getOptions) => {
      if (oxfmt === undefined) {
        return { messages: ["oxfmt is not installed."], ok: false };
      }
      const outcome = await attemptFormat(oxfmt, { getOptions, path, source });
      if ("error" in outcome) {
        return { messages: [formatErrorMessage(outcome.error)], ok: false };
      }
      if (outcome.result.errors.length > 0) {
        return {
          messages: formatFailureMessages(outcome.result.errors),
          ok: false,
        };
      }
      return { code: outcome.result.code, ok: true };
    },
    /**
    @param {Logger} log
    @param {string} file
    @param {readonly string[]} messages
    @returns {void}
    */
    logFormatFailure: (log, file, messages) => {
      log.error(`format-staged: Oxfmt failed on ${file}.`);
      for (const message of messages) {
        log.error(message);
      }
    },
    /**
    @param {string} path
    @param {string} file
    @param {PrepareContext} context
    @returns {Promise<   | { ok: false }   | { ok: true, write?: Write } >}
    */
    prepareFile: async (path, file, { getOptions, log }) => {
      const source = readFileSync(path, "utf8"),
        outcome = await formatSource(path, source, getOptions);
      if (!outcome.ok) {
        logFormatFailure(log, file, outcome.messages);
        return { ok: false };
      }
      if (outcome.code !== source) {
        return {
          ok: true,
          write: { file, formatted: outcome.code, path },
        };
      }
      return { ok: true };
    },
  },
  moduleExports = {
    formatErrorMessage,
    formatSource,
    isOxfmtMissing,
    logFormatFailure,
    prepareFile,
  };

export default moduleExports;
