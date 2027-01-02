// Count lint-disable directives so a checked-in baseline can reject new ones.
//
// The baseline tracks each file and rule separately. Removing a rule from a
// Comment, or removing a comment, lowers the count; adding one raises it. The
// Parser reads real comments, so examples inside strings are ignored.
import { parseSync } from "oxc-parser";

/** @typedef {Readonly<Record<string, Readonly<Record<string, number>> | undefined>>} SuppressionCounts */
/** @typedef {{ readonly baseline: number, readonly current: number, readonly file: string, readonly rule: string }} SuppressionChange */
/** @typedef {{ readonly directive: string, readonly file: string, readonly line: number, readonly rules: readonly string[] }} SuppressionDirective */

const {
    commentDirective,
    comparison,
    countRules,
    errorMessage,
    lineAt,
    parseSource,
    rulesInComment,
    scanDirectives,
    scanRules,
    scanSource,
  } = {
    /**
    @param {string} value
    @returns {{ readonly directive: string, readonly rules: readonly string[] } | false}
    */
    commentDirective: (value) => {
      const trimmed = value.trim(),
        [directive] = trimmed.split(/\s/, 1),
        [text] = trimmed.slice(directive.length).trim().split("--", 1),
        rules = text
          .split(",")
          .map((rule) => rule.trim())
          .filter((rule) => rule !== "");
      if (/^(?:eslint|oxlint)-disable(?:-next-line|-line)?$/.test(directive)) {
        if (
          text === "" ||
          rules.length === 0 ||
          rules.some((rule) => !/^[\w@/-]+$/.test(rule))
        ) {
          throw new Error(`Unsupported lint-disable directive: ${value}`);
        }
        return { directive, rules };
      }
      return false;
    },
    /**
    @param {{ readonly before: Readonly<Record<string, number>>, readonly file: string, readonly now: Readonly<Record<string, number>>, readonly rule: string }} input
    @returns {SuppressionChange | false}
    */
    comparison: ({ before, file, now, rule }) => {
      const current = now[rule] ?? 0,
        baseline = before[rule] ?? 0;
      if (current === baseline) {
        return false;
      }
      return { baseline, current, file, rule };
    },
    /**
    @param {readonly string[]} rules
    @returns {Readonly<Record<string, number>>}
    */
    countRules: (rules) => {
      /** @type {Record<string, number>} */
      const counts = {};
      for (const rule of rules) {
        counts[rule] = (counts[rule] ?? 0) + 1;
      }
      return counts;
    },
    /**
    @param {Readonly<import("oxc-parser").OxcError>} error
    @returns {string}
    */
    errorMessage: (/** @type {{ readonly message: string | null }} */ error) =>
      error.message ?? "",
    /**
    @param {string} source
    @param {number} offset
    @returns {number}
    */
    lineAt: (source, offset) => source.slice(0, offset).split("\n").length,
    /**
    @param {string} file
    @param {string} source
    @returns {import("oxc-parser").ParseResult}
    */
    parseSource: (file, source) => {
      const result = parseSync(file, source);
      if (result.errors.length > 0) {
        const messages = result.errors.map(errorMessage);
        throw new Error(
          `Cannot check suppressions in ${file}: ${messages.join("; ")}`,
        );
      }
      return result;
    },
    /**
    @param {string} value
    @returns {readonly string[]}
    */
    rulesInComment: (value) => {
      const parsed = commentDirective(value);
      if (parsed === false) {
        return [];
      }
      return parsed.rules;
    },
    /**
    @param {string} file
    @param {string} source
    @returns {readonly SuppressionDirective[]}
    */
    scanDirectives: (file, source) => {
      const result = parseSource(file, source),
        directives = [];
      for (const comment of result.comments) {
        const parsed = commentDirective(comment.value);
        if (parsed !== false) {
          directives.push({
            ...parsed,
            file,
            line: lineAt(source, comment.start),
          });
        }
      }
      return directives;
    },
    /**
    @param {readonly { readonly value: string }[]} comments
    @returns {readonly string[]}
    */
    scanRules: (comments) => {
      const rules = [];
      for (const comment of comments) {
        for (const rule of rulesInComment(comment.value)) {
          rules.push(rule);
        }
      }
      return rules;
    },
    /**
    @param {string} file
    @param {string} source
    @returns {readonly string[]}
    */
    scanSource: (file, source) => scanRules(parseSource(file, source).comments),
  },
  { keys } = {
    /**
    @param {Readonly<Record<string, unknown>>} first
    @param {Readonly<Record<string, unknown>>} second
    @returns {readonly string[]}
    */
    keys: (first, second) => {
      const all = new Set(Object.keys(first));
      for (const key of Object.keys(second)) {
        all.add(key);
      }
      return [...all].toSorted((left, right) => left.localeCompare(right));
    },
  },
  lintSuppressions = {
    /**
    @param {SuppressionCounts} current
    @param {SuppressionCounts} baseline
    @returns {readonly SuppressionChange[]}
    */
    compare: (current, baseline) => {
      /** @type {SuppressionChange[]} */
      const changes = [];
      for (const file of keys(current, baseline)) {
        const now = current[file] ?? {},
          before = baseline[file] ?? {};
        for (const rule of keys(now, before)) {
          const change = comparison({ before, file, now, rule });
          if (change !== false) {
            changes.push(change);
          }
        }
      }
      return changes;
    },
    /**
    @param {readonly (readonly [string, string])[]} files
    @returns {SuppressionCounts}
    */
    count: (files) => {
      /** @type {Record<string, Readonly<Record<string, number>>>} */
      const counts = {};
      for (const [file, source] of files) {
        const rules = countRules(scanSource(file, source));
        if (Object.keys(rules).length > 0) {
          counts[file] = rules;
        }
      }
      return counts;
    },
    /**
    @param {string} file
    @param {string} source
    @returns {readonly SuppressionDirective[]}
    */
    directives: (file, source) => scanDirectives(file, source),
    /**
    @param {SuppressionCounts} counts
    @returns {string}
    */
    format: (counts) => `${JSON.stringify(counts, undefined, 2)}\n`,
  };

export default lintSuppressions;
