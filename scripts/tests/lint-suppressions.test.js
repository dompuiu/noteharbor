// Verify lint-disable counting reads comments, not example text in strings.
import { describe, expect, test } from "vitest";
import lintSuppressions from "../lint-suppressions.js";

/** @typedef {import("../lint-suppressions.js").SuppressionCounts} SuppressionCounts */
/** @typedef {{ readonly expected: SuppressionCounts, readonly files: readonly (readonly [string, string])[], readonly title: string }} CountCase */
/** @typedef {{ readonly baseline: SuppressionCounts, readonly current: SuppressionCounts, readonly expected: readonly import("../lint-suppressions.js").SuppressionChange[], readonly title: string }} CompareCase */

const { compare, count, directives } = lintSuppressions,
  sourceWithSuppressions = [
    'const example = "// oxlint-disable max-lines";',
    "// eslint-disable-next-line max-lines, one-var -- Explanation.",
    "/* oxlint-disable no-null, max-statements -- Explanation. */",
    "// oxlint-disable-next-line max-lines",
  ].join("\n"),
  firstDirective = {
    directive: "eslint-disable-next-line",
    file: "src/example.ts",
    line: 2,
    rules: ["max-lines", "one-var"],
  },
  directiveCount = 3,
  /** @type {readonly CountCase[]} */
  countCases = [
    {
      expected: {
        "src/example.ts": {
          "max-lines": 2,
          "max-statements": 1,
          "no-null": 1,
          "one-var": 1,
        },
      },
      files: [["src/example.ts", sourceWithSuppressions]],
      title: "counts directive rules and ignores string examples",
    },
    {
      expected: { "src/first.ts": { "max-lines": 1 } },
      files: [
        ["src/first.ts", "// eslint-disable-next-line max-lines"],
        ["src/empty.ts", "const value = 1;"],
      ],
      title: "combines counts across files without adding empty entries",
    },
  ],
  /** @type {readonly CompareCase[]} */
  compareCases = [
    {
      baseline: {
        "src/add.ts": { "max-lines": 1 },
        "src/remove.ts": { "one-var": 2 },
      },
      current: {
        "src/add.ts": { "max-lines": 2 },
        "src/remove.ts": { "one-var": 1 },
      },
      expected: [
        {
          baseline: 1,
          current: 2,
          file: "src/add.ts",
          rule: "max-lines",
        },
        {
          baseline: 2,
          current: 1,
          file: "src/remove.ts",
          rule: "one-var",
        },
      ],
      title: "reports additions and removals separately",
    },
    {
      baseline: {},
      current: { "src/new.ts": { "max-lines": 1 } },
      expected: [
        {
          baseline: 0,
          current: 1,
          file: "src/new.ts",
          rule: "max-lines",
        },
      ],
      title: "treats missing files and rules as zero",
    },
  ];

describe("lint suppression counting", () => {
  test.each(countCases)(
    "$title",
    (/** @type {CountCase} */ { expected, files }) => {
      expect.hasAssertions();

      expect(count(files)).toStrictEqual(expected);
    },
  );

  test("rejects directives that suppress every rule", () => {
    expect.hasAssertions();

    expect(() => count([["src/example.ts", "// eslint-disable"]])).toThrow(
      "Unsupported lint-disable directive",
    );
  });
});

describe("lint suppression listing", () => {
  test("lists each directive with its line and marker", () => {
    expect.hasAssertions();

    const found = directives("src/example.ts", sourceWithSuppressions);

    expect(found).toHaveLength(directiveCount);
    expect(found[0]).toStrictEqual(firstDirective);
  });
});

describe("lint suppression comparison", () => {
  test.each(compareCases)(
    "$title",
    (/** @type {CompareCase} */ { baseline, current, expected }) => {
      expect.hasAssertions();

      expect(compare(current, baseline)).toStrictEqual(expected);
    },
  );
});
