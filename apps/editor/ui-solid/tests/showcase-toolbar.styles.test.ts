import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";

// `jsdom` cannot lay a flex row out, so the toolbar's wrapping contract is
// Pinned here over the stylesheet source: the three clusters wrap as whole
// Groups, each cluster wraps its own controls, and the bar never asks for more
// Width than its canvas has.

// Returns the whole at-rule body (nested rules included) that starts at
// `header`, so a container query's contents can be asserted without trusting
// Where the file happens to end it.
const { styles } = stylesSourceModule,
  braceDelta = function braceDelta(character: string | undefined): number {
    if (character === "{") {
      return 1;
    }
    if (character === "}") {
      return -1;
    }
    return 0;
  },
  matchingBraceEnd = function matchingBraceEnd(
    source: string,
    start: number,
  ): string | undefined {
    let depth = 0;

    for (
      let index = source.indexOf("{", start);
      index < source.length;
      index += 1
    ) {
      depth += braceDelta(source[index]);

      if (depth === 0) {
        return source.slice(start, index + 1);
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
    pattern: Readonly<RegExp>,
  ): RegExpMatchArray {
    const match = styles.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${pattern.source}`);
    }

    return match;
  },
  verifyNoViewportMediaQuerySizesThe =
    function verifyNoViewportMediaQuerySizesThe(): void {
      const mediaBlocks = styles
        .matchAll(/@media[^{]*\{/g)
        .map(
          (match: { readonly 0: string; readonly index: number | undefined }) =>
            atRule(styles.slice(match.index), match[0].replace(/\{$/, "")),
        )
        .toArray();

      expect(mediaBlocks.length).toBeGreaterThan(0);

      for (const block of mediaBlocks) {
        expect(block).not.toMatch(
          /\.showcase-filter-(?:bar|chips|progress|actions)/,
        );
      }
    };

describe("showcase toolbar styles 1", () => {
  test("the toolbar wraps whole clusters and spaces them by column", () => {
    expect.hasAssertions();

    const bar = requireMatch(
      /\n\.showcase-filter-bar\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bar).not.toBeNull();
    expect(bar[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(bar[1]).toMatch(/gap:\s*8px 12px/);
  });
});

describe("showcase toolbar styles 2", () => {
  test("the view controls keep their own width and wrap inside it", () => {
    expect.hasAssertions();

    const actions = requireMatch(
      /\n\.showcase-filter-actions\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(actions).not.toBeNull();
    // `none` keeps CARD LAYOUT / PHOTO SIZE / Slideshow from squeezing each
    // Other; the cap is what lets the cluster wrap at the canvas edge.
    expect(actions[1]).toMatch(/flex:\s*none/);
    expect(actions[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(actions[1]).toMatch(/max-width:\s*100%/);
  });
});

describe("showcase toolbar styles 3", () => {
  test("the chips absorb the row's spare width", () => {
    expect.hasAssertions();

    const chips = requireMatch(
      /\n\.showcase-filter-chips\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(chips).not.toBeNull();
    // Growth here is what keeps the rail and the view controls at the far
    // End: it spends the free space before either auto margin can split it.
    expect(chips[1]).toMatch(/flex:\s*1 1 auto/);
    expect(chips[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(chips[1]).toMatch(/max-width:\s*100%/);
  });
});

describe("showcase toolbar styles 4", () => {
  test("the owned reading wraps before it overflows", () => {
    expect.hasAssertions();

    const progress = requireMatch(
      /\n\.showcase-filter-progress\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(progress).not.toBeNull();
    expect(progress[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(progress[1]).toMatch(/min-width:\s*0/);
    expect(progress[1]).toMatch(/max-width:\s*100%/);
  });
});

describe("showcase toolbar styles 5", () => {
  test("the owned meter shrinks before it wraps", () => {
    expect.hasAssertions();

    const meter = requireMatch(
      /\n\.showcase-progress\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(meter).not.toBeNull();
    expect(meter[1]).toMatch(/flex:\s*0 1 auto/);
    expect(meter[1]).toMatch(/width:\s*120px/);
    expect(meter[1]).toMatch(/min-width:\s*40px/);
  });
});

describe("showcase toolbar styles 6", () => {
  test("each labeled control can stack its caption over its pill", () => {
    expect.hasAssertions();

    for (const selector of [
      "showcase-layout-control",
      "showcase-photo-size-control",
    ]) {
      const rule = requireMatch(
        new RegExp(`\\n\\.${selector}\\s*\\{([^}]*)\\}`),
      );

      expect(rule).not.toBeNull();
      expect(rule[1]).toMatch(/flex-wrap:\s*wrap/);
    }
  });
});

describe("showcase toolbar styles 7", () => {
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
});

describe("showcase toolbar styles 8", () => {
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
});

// The toolbar follows the canvas (`showcase-shell`), not the window: a
// Pinned rail narrows it while the viewport stays wide. The old phone rule
// Lived on `@media (max-width: 560px)`, which measured the wrong box, so no
// Viewport media block may touch the toolbar.
describe("showcase toolbar styles 9", () => {
  test("no viewport media query sizes the toolbar", () => {
    expect.hasAssertions();

    verifyNoViewportMediaQuerySizesThe();
  });
});
