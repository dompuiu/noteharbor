import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
    expectCssBlock,
    expectStyleMatches,
    expectStyleNotMatches,
    requireMatch,
    styles,
  } = stylesSupport,
  verifyTheEmptyStateCentresInThePart1 =
    function verifyTheEmptyStateCentresInThePart1(): void {
      expectStyleMatches([
        /\.table-scroll-content\.is-empty-view\s*\{\s*height:\s*100%/,
        /\.table-scroll-content\.is-empty-view\s*>\s*table\s*\{[^}]*height:\s*100%/,
      ]);
      expectCssBlock(/^\.table-empty-cell\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [/vertical-align:\s*middle/, /padding:\s*32px 0/],
        },
      ]);
    },
  verifyTheEmptyStateCentresInThePart2 =
    function verifyTheEmptyStateCentresInThePart2(): void {
      expectCssBlock(/^\.table-empty-frame\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /position:\s*sticky/,
            /left:\s*0/,
            /width:\s*min\(100%,\s*100cqw\)/,
            /padding:\s*0 16px/,
          ],
        },
      ]);
    },
  verifyTheEmptyStateCentresInThe =
    function verifyTheEmptyStateCentresInThe(): void {
      verifyTheEmptyStateCentresInThePart1();
      verifyTheEmptyStateCentresInThePart2();
    },
  verifyBodyCellsClipALongValuePart1 =
    function verifyBodyCellsClipALongValuePart1(): void {
      const cells = requireMatch(
        /^\.table-row-link > td\s*\{(?<declarations>[^}]*)\}/m,
      );

      expect(cells).not.toBeNull();
      expect(cells[1]).toMatch(/overflow:\s*hidden/);
      expect(cells[1]).toMatch(/text-overflow:\s*ellipsis/);
      expect(cells[1]).toMatch(/white-space:\s*nowrap/);
    },
  verifyBodyCellsClipALongValuePart2 =
    function verifyBodyCellsClipALongValuePart2(): void {
      // The empty view's cell wraps its message and must not inherit the clip.
      const emptyCell = requireMatch(
        /^\.table-empty-cell\s*\{(?<declarations>[^}]*)\}/m,
      );

      expect(emptyCell).not.toBeNull();
      expect(emptyCell[1]).not.toMatch(/text-overflow/);
    },
  verifyBodyCellsClipALongValue =
    function verifyBodyCellsClipALongValue(): void {
      verifyBodyCellsClipALongValuePart1();
      verifyBodyCellsClipALongValuePart2();
    },
  verifyALongFilterValueClipsInsidePart1 =
    function verifyALongFilterValueClipsInsidePart1(): void {
      expectCssBlock(/^\.table-filter-unit\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/max-width:\s*100%/] },
      ]);
      expectCssBlock(/^\.table-filter-chip\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/flex:\s*0 1 auto/, /min-width:\s*0/] },
      ]);
    },
  verifyALongFilterValueClipsInsidePart2 =
    function verifyALongFilterValueClipsInsidePart2(): void {
      expectCssBlock(
        /^\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/m,
        [
          {
            group: 1,
            patterns: [
              /overflow:\s*hidden/,
              /text-overflow:\s*ellipsis/,
              /white-space:\s*nowrap/,
            ],
          },
        ],
      );
    },
  verifyALongFilterValueClipsInsidePart3 =
    function verifyALongFilterValueClipsInsidePart3(): void {
      expectCssBlock(
        /^\.table-filter-chip-remove\s*\{(?<declarations>[^}]*)\}/m,
        [{ group: 1, patterns: [/flex:\s*0 0 auto/] }],
      );
    },
  verifyALongFilterValueClipsInside =
    function verifyALongFilterValueClipsInside(): void {
      verifyALongFilterValueClipsInsidePart1();
      verifyALongFilterValueClipsInsidePart2();
      verifyALongFilterValueClipsInsidePart3();
    };

describe("table styles 1", () => {
  test("find floats in the viewport's corner above the rows", () => {
    expect.hasAssertions();

    const find = requireMatch(
      /^\.table-find-bar\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(find).not.toBeNull();
    // A card in the viewport's corner: absolutely placed, capped at 560px and
    // Lifted off the rows with the shared shadow.
    expect(find[1]).toMatch(/position:\s*absolute/);
    expect(find[1]).toMatch(/top:\s*7px/);
    expect(find[1]).toMatch(/right:\s*12px/);
    expect(find[1]).toMatch(/z-index:\s*6/);
  });
});

describe("table styles 2", () => {
  test("find caps its width and lifts off the rows with the shared shadow", () => {
    expect.hasAssertions();

    const find = requireMatch(
      /^\.table-find-bar\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(find).not.toBeNull();
    expect(find[1]).toMatch(/width:\s*min\(560px,\s*calc\(100% - 24px\)\)/);
    expect(find[1]).toMatch(/box-shadow:\s*var\(--shadow-md\)/);
  });
});

// A connector names the chip that follows it, so prefix and chip wrap as one
// Unit: a line may start with "AND Company PM" but never ends on a bare
// "and". One chip per unit is also what lets a long run of ORed values wrap
// Between chips instead of overflowing under the rail's controls.
describe("table styles 3", () => {
  test("a connector travels with its chip", () => {
    expect.hasAssertions();

    const unit = requireMatch(
      /^\.table-filter-unit\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(unit).not.toBeNull();
    expect(unit[1]).toMatch(/display:\s*inline-flex/);
    expect(unit[1]).toMatch(/align-items:\s*center/);
    expect(unit[1]).toMatch(/flex:\s*0 0 auto/);
  });
});

// Add note leads the cluster, then Reset sits before Columns and no slot
// Reserves its space, so Columns keeps the card's right edge whether or not
// The view is dirty, and the rail never shows a hole for a control that is
// Not there.
describe("table styles 4", () => {
  test("the rail reserves no slot for the reset control", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(/\.table-reset-slot/);

    // Reset carries no class or rule of its own: the cluster's shared gap
    // Carries its icon and nowrap keeps its label on one line.
    expect(styles).not.toMatch(/^\.table-reset-view\s*\{/m);
  });
});

// An empty view is a message, not a missing page: the table stretches to the
// Scrollport so the message centres in the rows region. The class is set from
// The rendered row counts, so a deferred frame that still holds stale rows
// Never stretches them. The cell spans the table's 1200px floor, which can be
// Wider than the card, so the frame pins to the visible scrollport instead of
// Centring somewhere past the card's right edge.
describe("table styles 5", () => {
  test("the empty state centres in the rows region", () => {
    expect.hasAssertions();

    verifyTheEmptyStateCentresInThe();
  });
});

// A body cell is one line. The virtualizer places rows at a fixed 45px and
// Never measures them, so a pasted 200-character denomination would wrap its
// Row past its own slot and shift every row below it. The cell clips with an
// Ellipsis instead; the full value travels in the cell's title.
describe("table styles 6", () => {
  test("body cells clip a long value to one line", () => {
    expect.hasAssertions();

    verifyBodyCellsClipALongValue();
  });
});

// The thumbnail cell holds an image, never a value the body ellipsis could
// Truncate. The 56px image overflows the 55px content box by a pixel, and
// Chrome would paint the ellipsis as a lone dot against the cell's edge.
describe("table styles 7", () => {
  test("the thumbnail cell clips without a truncation ellipsis", () => {
    expect.hasAssertions();

    const thumb = requireMatch(
      /^\.table-row-link > \.table-thumb-cell\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(thumb).not.toBeNull();
    expect(thumb[1]).toMatch(/text-overflow:\s*clip/);
  });
});

// A filter value pasted from a grading page can be longer than the rail. The
// Unit caps itself at the chip line, the chip gives way, and the value ends
// In an ellipsis so its remove cross stays on the card.
describe("table styles 8", () => {
  test("a long filter value clips inside its chip", () => {
    expect.hasAssertions();

    verifyALongFilterValueClipsInside();
  });
});

// A failed load keeps the table's footprint instead of leaving the page as a
// Single red line, and its message can carry an unbroken server path.
describe("table styles 9", () => {
  test("the load-error panel keeps the card and wraps its detail", () => {
    expect.hasAssertions();

    expectCssBlock(/^\.table-shell\s*\{(?<declarations>[^}]*)\}/m, [
      { group: 1, patterns: [/flex-direction:\s*column/] },
    ]);
    expectStyleNotMatches([
      /^\.table-loading\s*\{/m,
      /^\.table-load-error\s*\{/m,
    ]);
    expectCssBlock(/^\.table-load-error-body\s*\{(?<declarations>[^}]*)\}/m, [
      { group: 1, patterns: [/margin:\s*auto/] },
    ]);
    expectStyleNotMatches([/^\.table-load-error\s*\{/m]);
    expectCssBlock(/^\.table-load-error-detail\s*\{(?<declarations>[^}]*)\}/m, [
      { group: 1, patterns: [/overflow-wrap:\s*anywhere/] },
    ]);
  });
});

// The editor's tag row and the filter row share one Clear all, so the hover
// Stays in the warm accent family and no second, drifting rule exists.
describe("table styles 10", () => {
  test("clear-all hover stays in the accent family", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\.table-filter-clear-all:hover\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/color:\s*var\(--accent-strong\)/);
    expect(rule[1]).not.toMatch(/var\(--text\)/);
    expect(styles).not.toMatch(/\.tags-filter-clear-all\s*\{/);
  });
});

// The note editor's tag chips reuse the filter chip metrics rather than
// Carrying a second set that can drift. Only the value's cursor and weight
// Differ, because it is not an in-place editor inside `.field-block`.
describe("table styles 11", () => {
  test("the editor's tag chips defer to the filter chip rules", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(/\.tags-filter-chip\s*\{/);

    const value = requireMatch(
      /\.tags-filter-chip\s+\.table-filter-chip-value\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(value).not.toBeNull();
    expect(value[1]).toMatch(/cursor:\s*default/);
    expect(value[1]).toMatch(/font-weight:\s*600/);
  });
});
