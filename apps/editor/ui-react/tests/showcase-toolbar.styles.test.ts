import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";

let { styles } = stylesSourceModule;

// `jsdom` cannot lay a flex row out, so the toolbar's wrapping contract is
// Pinned here over the stylesheet source: the three clusters wrap as whole
// Groups, each cluster wraps its own controls, and the bar never asks for more
// Width than its canvas has.

// Returns the whole at-rule body (nested rules included) that starts at
// `header`, so a container query's contents can be asserted without trusting
// Where the file happens to end it.
const matchingBraceEnd = function matchingBraceEnd(
    source: string,
    start: number,
  ): string | undefined {
    let depth = 0;

    for (
      let index = source.indexOf("{", start);
      index < source.length;
      index += 1
    ) {
      if (source[index] === "{") {
        depth += 1;
      } else if (source[index] === "}") {
        depth -= 1;

        if (depth === 0) {
          return source.slice(start, index + 1);
        }
      }
    }

    return undefined;
  },
  atRule = function atRule(source: string, header: string): string | undefined {
    const start = source.indexOf(header);

    if (start === -1) {
      return undefined;
    }

    return matchingBraceEnd(source, start);
  },
  requireMatch = function requireMatch(
    source: string,
    pattern: RegExp,
  ): RegExpMatchArray {
    const match = source.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${String(pattern)}`);
    }

    return match;
  };

describe("showcase toolbar styles", () => {
  test("the toolbar wraps whole clusters and spaces them by column", () => {
    expect.hasAssertions();

    const bar = requireMatch(
      styles,
      /\n\.showcase-filter-bar\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bar).not.toBeNull();
    expect(bar[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(bar[1]).toMatch(/gap:\s*8px 12px/);
  });

  test("the view controls keep their own width and wrap inside it", () => {
    expect.hasAssertions();

    const actions = requireMatch(
      styles,
      /\n\.showcase-filter-actions\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(actions).not.toBeNull();
    // `none` keeps CARD LAYOUT / PHOTO SIZE / Slideshow from squeezing each
    // Other; the cap is what lets the cluster wrap at the canvas edge.
    expect(actions[1]).toMatch(/flex:\s*none/);
    expect(actions[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(actions[1]).toMatch(/max-width:\s*100%/);
  });

  test("the chips absorb the row's spare width", () => {
    expect.hasAssertions();

    const chips = requireMatch(
      styles,
      /\n\.showcase-filter-chips\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(chips).not.toBeNull();
    // Growth here is what keeps the rail and the view controls at the far
    // End: it spends the free space before either auto margin can split it.
    expect(chips[1]).toMatch(/flex:\s*1 1 auto/);
    expect(chips[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(chips[1]).toMatch(/max-width:\s*100%/);
  });

  test("the owned reading wraps before it overflows", () => {
    expect.hasAssertions();

    const progress = requireMatch(
      styles,
      /\n\.showcase-filter-progress\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(progress).not.toBeNull();
    expect(progress[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(progress[1]).toMatch(/min-width:\s*0/);
    expect(progress[1]).toMatch(/max-width:\s*100%/);
  });

  test("the owned meter shrinks before it wraps", () => {
    expect.hasAssertions();

    const meter = requireMatch(
      styles,
      /\n\.showcase-progress\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(meter).not.toBeNull();
    expect(meter[1]).toMatch(/flex:\s*0 1 auto/);
    expect(meter[1]).toMatch(/width:\s*120px/);
    expect(meter[1]).toMatch(/min-width:\s*40px/);
  });

  test("each labeled control can stack its caption over its pill", () => {
    expect.hasAssertions();

    for (const selector of [
      "showcase-layout-control",
      "showcase-photo-size-control",
    ]) {
      const rule = requireMatch(
        styles,
        new RegExp(`\\n\\.${selector}\\s*\\{([^}]*)\\}`),
      );

      expect(rule).not.toBeNull();
      expect(rule[1]).toMatch(/flex-wrap:\s*wrap/);
    }
  });

  test("a wrapped view-control row keeps the bar's right edge", () => {
    expect.hasAssertions();

    const wrapped = atRule(
      styles,
      "@container showcase-shell (max-width: 1322px)",
    );

    expect(wrapped).not.toBeNull();
    expect(wrapped).toMatch(
      /\.showcase-filter-actions\s*\{[^}]*margin-left:\s*auto/,
    );
  });

  test("a phone-width canvas left-aligns every stacked row", () => {
    expect.hasAssertions();

    const narrow = atRule(
      styles,
      "@container showcase-shell (max-width: 600px)",
    );

    expect(narrow).not.toBeNull();
    expect(narrow).toMatch(
      /\.showcase-filter-progress,\s*\.showcase-filter-actions\s*\{[^}]*margin-left:\s*0/,
    );
  });

  // The toolbar follows the canvas (`showcase-shell`), not the window: a
  // Pinned rail narrows it while the viewport stays wide. The old phone rule
  // Lived on `@media (max-width: 560px)`, which measured the wrong box, so no
  // Viewport media block may touch the toolbar.
  test("no viewport media query sizes the toolbar", () => {
    expect.hasAssertions();

    const mediaBlocks = [...styles.matchAll(/@media[^{]*\{/g)].map((match) =>
      atRule(styles.slice(match.index), match[0].replace(/\{$/, "")),
    );

    expect(mediaBlocks.length).toBeGreaterThan(0);

    for (const block of mediaBlocks) {
      expect(block).not.toMatch(
        /\.showcase-filter-(?:bar|chips|progress|actions)/,
      );
    }
  });
});
