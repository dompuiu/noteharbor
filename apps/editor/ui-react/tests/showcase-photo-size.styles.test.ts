import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";

// `jsdom` cannot resolve the shared grid's computed columns, so the photo-size
// Grid contract is pinned here over the stylesheet source: the auto-fill grid
// Reads its minimum card width from the custom property the control sets.

// Returns the whole at-rule body (nested rules included) that starts at
// `header`, so the rail's container query contents can be asserted without
// Trusting where the file happens to end them.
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
  closingBraceIndex = function closingBraceIndex(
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
  atRule = function atRule(header: string): string | undefined {
    const start = styles.indexOf(header);

    if (start === -1) {
      return undefined;
    }

    {
      const end = closingBraceIndex(styles, start);
      if (end === undefined) {
        return undefined;
      }
      return styles.slice(start, end + 1);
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
  expectMatchesAll = function expectMatchesAll(
    value: string | undefined,
    patterns: readonly Readonly<RegExp>[],
  ): void {
    expect(value).not.toBeNull();

    for (const pattern of patterns) {
      expect(value).toMatch(pattern);
    }
  },
  verifyAuctionSingleColumn = function verifyAuctionSingleColumn(): void {
    const singleColumn = requireMatch(
      /\.showcase-grid\[data-catalog-layout="rail"\]\[data-photo-size="medium"\],\s*\.showcase-grid\[data-catalog-layout="rail"\]\[data-photo-size="large"\]\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(singleColumn).not.toBeNull();
    expect(singleColumn[1]).toMatch(
      /grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );
  },
  verifyTheAuctionRailFillsItsRow =
    function verifyTheAuctionRailFillsItsRow(): void {
      const small = requireMatch(
        /\.showcase-grid\[data-catalog-layout="rail"\]\[data-photo-size="small"\]\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(small).not.toBeNull();
      expect(small[1]).toMatch(
        /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
      );

      verifyAuctionSingleColumn();
    },
  verifyWidestRailCountsStep = function verifyWidestRailCountsStep(): void {
    const widest = atRule("@container showcase-shell (min-width: 1720px)");

    expectMatchesAll(widest, [
      /\[data-photo-size="small"\]\s*\{[^}]*repeat\(5,\s*minmax\(0,\s*1fr\)\)/,
      /\[data-photo-size="medium"\]\s*\{[^}]*repeat\(4,\s*minmax\(0,\s*1fr\)\)/,
      /\[data-photo-size="large"\]\s*\{[^}]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
    ]);
  },
  verifyTheRailSColumnCountsStep =
    function verifyTheRailSColumnCountsStep(): void {
      const wide = atRule("@container showcase-shell (min-width: 1320px)");

      expectMatchesAll(wide, [
        /\[data-photo-size="small"\]\s*\{[^}]*repeat\(4,\s*minmax\(0,\s*1fr\)\)/,
        /\[data-photo-size="medium"\]\s*\{[^}]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
        /\[data-photo-size="large"\]\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
      ]);

      verifyWidestRailCountsStep();
    };

describe("showcase photo size styles 1", () => {
  test("the grid auto-fills from the photo-size custom property with a 16px gap", () => {
    expect.hasAssertions();

    const rule = requireMatch(/\n\.showcase-grid\s*\{(?<declarations>[^}]*)\}/);

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/display:\s*grid/);
    expect(rule[1]).toMatch(
      /grid-template-columns:\s*repeat\(\s*auto-fill,\s*minmax\(var\(--showcase-card-min,\s*200px\),\s*1fr\)\s*\)/,
    );
    expect(rule[1]).toMatch(/gap:\s*16px/);
  });
});

// Auto-fill picks the same column count for two rail minimums at many
// Widths, so the rail names a count per size: the row fills, and each size
// Keeps a width of its own.
describe("showcase photo size styles 2", () => {
  test("the Auction rail fills its row with a column count per size", () => {
    expect.hasAssertions();

    verifyTheAuctionRailFillsItsRow();
  });
});

describe("showcase photo size styles 3", () => {
  test("the rail's column counts step up with the canvas width", () => {
    expect.hasAssertions();

    verifyTheRailSColumnCountsStep();
  });
});

// The photo well sets the card's height from its width, exactly like the
// Library label, so a wider rail card also gives the plate more room. The
// Centring is shared with the placeholder's plate.
describe("showcase photo size styles 4", () => {
  test("the rail photo sets the card height from its own width", () => {
    expect.hasAssertions();

    const plates = requireMatch(
        /\.showcase-card--rail \.showcase-catalog-photo,\s*\.showcase-card--rail \.showcase-catalog-wellshot\s*\{(?<declarations>[^}]*)\}/,
      ),
      rule = requireMatch(
        /\.showcase-card--rail \.showcase-catalog-photo\s*\{(?<declarations>[^}]*)\}/,
      );

    expect(plates).not.toBeNull();
    expect(rule).not.toBeNull();
    expect(plates[1]).toMatch(/align-self:\s*center/);
    expect(rule[1]).toMatch(/aspect-ratio:\s*2\s*\/\s*1/);
    expect(rule[1]).toMatch(/height:\s*auto/);
  });
});

// An unseen placeholder has no photo to size the card, so its well takes the
// Photo's 2/1 plate instead of filling the body's 148px floor. In the rail it
// Then stands exactly as tall as the note cards.
describe("showcase photo size styles 5", () => {
  test("the rail placeholder plate stays centred at its own width", () => {
    expect.hasAssertions();

    const plates = requireMatch(
      /\.showcase-card--rail \.showcase-catalog-photo,\s*\.showcase-card--rail \.showcase-catalog-wellshot\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(plates).not.toBeNull();
    expect(plates[1]).toMatch(/align-self:\s*center/);
    expect(plates[1]).toMatch(/width:\s*auto/);
  });
});

describe("showcase photo size styles 6", () => {
  test("the rail placeholder well keeps the photo's 2/1 shape", () => {
    expect.hasAssertions();

    const well = requireMatch(
      /\.showcase-card--rail \.showcase-catalog-wellshot \.showcase-catalog-well\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(well).not.toBeNull();
    expect(well[1]).toMatch(/aspect-ratio:\s*2\s*\/\s*1/);
    expect(well[1]).not.toMatch(/height:\s*100%/);
  });
});

describe("showcase photo size styles 7", () => {
  test("the rail's column queries measure the canvas, not the viewport", () => {
    expect.hasAssertions();

    const body = requireMatch(
      /\.screen-stack\.showcase-screen > \.screen-body\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(body).not.toBeNull();
    expect(body[1]).toMatch(/container-type:\s*inline-size/);
    expect(body[1]).toMatch(/container-name:\s*showcase-shell/);
  });
});

// Below 560px of canvas there is no room for a photo and an identity rail
// Side by side: the rail card becomes one column with the scan on top, and
// Its catalog line wraps instead of clipping to a fragment.
describe("showcase photo size styles 8", () => {
  test("a narrow canvas stacks the Auction rail under the photo", () => {
    expect.hasAssertions();

    const narrow = atRule("@container showcase-shell (max-width: 560px)");

    expect(narrow).not.toBeNull();
    expect(narrow).toMatch(
      /\[data-catalog-layout="rail"\]\[data-photo-size\]\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );
    expect(narrow).toMatch(
      /\.showcase-card--rail \.showcase-catalog-body\s*\{[^}]*flex-direction:\s*column/,
    );
    expect(narrow).toMatch(
      /\.showcase-card--rail \.showcase-catalog-code,[\s\S]*?white-space:\s*normal/,
    );
  });
});

describe("showcase photo size styles 9", () => {
  test("marks the chosen size with the surface disc and its own ring", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\.showcase-photo-size-option:has\(input:checked\)\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/background:\s*var\(--surface\)/);
    expect(rule[1]).toMatch(
      /box-shadow:\s*inset 0 0 0 1px var\(--border-control\)/,
    );
  });
});

describe("showcase photo size styles 10", () => {
  test("draws each option as a pill-sized disc in one pill", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\n\.showcase-photo-size-option\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/width:\s*32px/);
    expect(rule[1]).toMatch(/height:\s*32px/);
    expect(rule[1]).toMatch(/border-radius:\s*var\(--radius-pill\)/);
  });
});

// A Small card is 200px wide at its narrowest, so its title bar has to give
// The caption more of that width or the denomination falls off the end.
describe("showcase photo size styles 11", () => {
  test("tightens the card title's inset on a Small grid", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\.showcase-grid\[data-photo-size="small"\] \.showcase-reorder-title\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/right:\s*32px/);
    expect(rule[1]).toMatch(/left:\s*32px/);
  });
});
