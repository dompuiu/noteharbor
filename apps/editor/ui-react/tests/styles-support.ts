import { expect } from "vitest";
import stylesSourceModule from "./support/styles-source";

// `jsdom` cannot resolve `:hover` from a stylesheet, so the hover rule is
// Pinned here as a static contract over the source instead of a rendered
// Assertion.

// Returns the whole at-rule body (nested rules included) that starts at
// `header`, so a container query's contents can be asserted without trusting
// Where the file happens to end it.
interface MatchView {
  readonly [index: number]: string | undefined;
  readonly index?: number;
  readonly input?: string;
  readonly length: number;
}

interface MatchGroupExpectation {
  readonly absent?: readonly Readonly<RegExp>[];
  readonly group: number;
  readonly patterns?: readonly Readonly<RegExp>[];
}

const { STYLE_FILES, styles } = stylesSourceModule,
  braceDelta = function braceDelta(character: string | undefined): number {
    if (character === "{") {
      return 1;
    }
    if (character === "}") {
      return -1;
    }
    return 0;
  },
  findAtRuleEnd = function findAtRuleEnd(
    source: string,
    start: number,
  ): number | undefined {
    let depth = 0;

    for (
      let index = source.indexOf("{", start);
      index < source.length;
      index += 1
    ) {
      depth += braceDelta(source[index]);

      if (depth === 0) {
        return index;
      }
    }

    return undefined;
  },
  atRule = function atRule(source: string, header: string): string | undefined {
    const start = source.indexOf(header);

    if (start === -1) {
      return undefined;
    }

    {
      const end = findAtRuleEnd(source, start);

      if (end === undefined) {
        return undefined;
      }

      return source.slice(start, end + 1);
    }
  },
  requireMatch = function requireMatch(
    pattern: Readonly<RegExp>,
  ): RegExpMatchArray {
    const match = styles.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${pattern.source}`);
    }

    return match;
  },
  expectValueMatches = function expectValueMatches(
    value: string | MatchView | undefined,
    patterns: readonly Readonly<RegExp>[],
  ): void {
    for (const pattern of patterns) {
      expect(value).toMatch(pattern);
    }
  },
  expectValueNotMatches = function expectValueNotMatches(
    value: string | MatchView | undefined,
    patterns: readonly Readonly<RegExp>[],
  ): void {
    if (value === undefined) {
      throw new Error("Expected a value to check against absent patterns.");
    }

    for (const pattern of patterns) {
      expect(value).not.toMatch(pattern);
    }
  },
  expectStyleMatches = function expectStyleMatches(
    patterns: readonly Readonly<RegExp>[],
  ): void {
    expectValueMatches(styles, patterns);
  },
  expectStyleNotMatches = function expectStyleNotMatches(
    patterns: readonly Readonly<RegExp>[],
  ): void {
    expectValueNotMatches(styles, patterns);
  },
  verifyMatch = function verifyMatch(
    match: MatchView,
    expectations: readonly MatchGroupExpectation[],
  ): void {
    expect(match).not.toBeNull();

    for (const expectation of expectations) {
      if (expectation.patterns) {
        expectValueMatches(match[expectation.group], expectation.patterns);
      }
      if (expectation.absent) {
        expectValueNotMatches(match[expectation.group], expectation.absent);
      }
    }
  },
  expectCssBlock = function expectCssBlock(
    pattern: Readonly<RegExp>,
    expectations: readonly MatchGroupExpectation[] = [],
  ): RegExpMatchArray {
    const match = requireMatch(pattern);
    verifyMatch(match, expectations);
    return match;
  },
  expectAtRule = function expectAtRule(
    header: string,
    patterns: readonly Readonly<RegExp>[],
    absent: readonly Readonly<RegExp>[] = [],
  ): void {
    const block = atRule(styles, header);

    expect(block, header).toBeDefined();

    expectValueMatches(block, patterns);
    expectValueNotMatches(block, absent);
  },
  boxSides = function boxSides(
    block: string,
    property: string,
  ): readonly number[] {
    const pattern = new RegExp(`${property}:\\s*([^;]+);`),
      value = pattern.exec(block)?.[1];

    if (value === undefined) {
      throw new Error(`Expected ${property} on the rule`);
    }

    {
      const [top, right = top, bottom = top, left = right] = value
        .trim()
        .split(/\s+/)
        .map((part) => Number(/-?\d+(?:\.\d+)?/.exec(part)?.[0]));

      return [top, right, bottom, left];
    }
  },
  expectRingPadding = function expectRingPadding(
    selector: string,
    padding: readonly number[],
    minimum: number,
  ): void {
    for (const value of padding) {
      expect(value, `${selector} padding`).toBeGreaterThanOrEqual(minimum);
    }
  },
  requireScrollingBody = function requireScrollingBody(
    selector: string,
  ): RegExpMatchArray {
    return requireMatch(
      new RegExp(
        // eslint-disable-next-line unicorn/prefer-string-raw -- literal replacement satisfies unicorn-js/no-unsafe-string-replacement
        `^${selector.replaceAll(".", "\\.")}\\s*\\{([^}]*)\\}`,
        "m",
      ),
    );
  },
  expectScrollingBodyReservesRing = function expectScrollingBodyReservesRing(
    selector: string,
    outline: number,
    offset: number,
  ): void {
    const body = requireScrollingBody(selector),
      padding = boxSides(body[1], "padding"),
      margin = boxSides(body[1], "margin");

    expect(body, selector).not.toBeNull();
    expect(body[1], selector).toMatch(/overflow-y:\s*auto/);

    expectRingPadding(selector, padding, outline + offset);

    // The negative margin cancels the padding, so nothing moves.
    expect(margin, `${selector} margin`).toStrictEqual(
      padding.map((value) => -value),
    );
  },
  roomPalette = function roomPalette(): RegExpMatchArray {
    return requireMatch(
      /\.slideshow-screen--overlay,\s*\n\.image-popover-overlay\s*\{(?<declarations>[^}]*)\}/,
    );
  },
  expectRing = function expectRing(block: string, label?: string): void {
    expect(block, label).toMatch(/outline:\s*2px solid var\(--accent\)/);
    expect(block, label).toMatch(/outline-offset:\s*2px/);
  },
  isMatchingSelector = function isMatchingSelector(
    selectors: string,
    selector: string,
  ): boolean {
    return selectors
      .split(",")
      .map((part) => part.trim())
      .includes(selector);
  },
  zIndex = function zIndex(selector: string): number {
    // Comments can sit between rules, so read the declarations from a copy
    // Without them; a grouped selector list still counts as one rule.
    const source = styles.replaceAll(/\/\*[\s\S]*?\*\//g, "");

    for (const match of source.matchAll(
      /(?<selectors>[^{}]+)\{(?<declarations>[^{}]*)\}/g,
    )) {
      const [, selectors] = match;

      if (isMatchingSelector(selectors, selector)) {
        return Number(/z-index:\s*(?<zIndex>\d+)/.exec(match[2])?.[1]);
      }
    }
    throw new Error(`Expected a rule for ${selector}`);
  },
  popoverWidthRule = function popoverWidthRule(
    header: string,
  ): string | undefined {
    for (let from = 0; ; from += header.length) {
      from = styles.indexOf(header, from);

      if (from < 0) {
        return undefined;
      }

      const block = atRule(styles.slice(from), header);

      if (block?.includes(".image-popover-stage") === true) {
        return block;
      }
    }
  },
  braceDepth = function braceDepth(source: string): number {
    let depth = 0;

    for (const char of source.replaceAll(/\/\*[\s\S]*?\*\//g, "")) {
      if (char === "{") {
        depth += 1;
      } else if (char === "}") {
        depth -= 1;
      }
    }

    return depth;
  },
  stylesSupportModule = {
    STYLE_FILES,
    atRule,
    boxSides,
    braceDelta,
    braceDepth,
    expectAtRule,
    expectCssBlock,
    expectRing,
    expectScrollingBodyReservesRing,
    expectStyleMatches,
    expectStyleNotMatches,
    expectValueMatches,
    expectValueNotMatches,
    isMatchingSelector,
    popoverWidthRule,
    requireMatch,
    requireScrollingBody,
    roomPalette,
    styles,
    verifyMatch,
    zIndex,
  };

export default stylesSupportModule;
