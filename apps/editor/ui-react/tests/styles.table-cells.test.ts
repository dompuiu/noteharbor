import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch, styles } = stylesSupport,
  verifyTheCompactControlColumnsUseA =
    function verifyTheCompactControlColumnsUseA(): void {
      expectCssBlock(/\.table-order-cell\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/padding-left:\s*4px/, /padding-right:\s*4px/] },
      ]);
      expectCssBlock(/\.table-thumb-cell\s*\{(?<declarations>[^}]*)\}/, [
        { group: 1, patterns: [/padding-left:\s*6px/, /padding-right:\s*6px/] },
      ]);
      expectCssBlock(/\.table-actions-cell\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /padding-left:\s*4px/,
            /padding-right:\s*4px/,
            /white-space:\s*nowrap/,
          ],
        },
      ]);
    },
  verifyPinnedCellsKeepTheRowS = function verifyPinnedCellsKeepTheRowS(): void {
    const ring = requireMatch(
      /\.table-row-link--active > td[^{]*\{(?<declarations>[^}]*box-shadow[^}]*)\}/,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/inset 0 1px 0 var\(--accent\)/);

    {
      const cell = requireMatch(
        /\.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(cell[1]).not.toMatch(/outline:/);
      expect(cell[1]).not.toMatch(/overflow:\s*hidden/);
    }
  };

describe("table styles 1", () => {
  test("the compact control columns use a few pixels of horizontal padding", () => {
    expect.hasAssertions();

    verifyTheCompactControlColumnsUseA();
  });
});

describe("table styles 2", () => {
  test("the drag handle column is 24px wide", () => {
    expect.hasAssertions();

    const drag = requireMatch(/\.drag-cell\s*\{(?<declarations>[^}]*)\}/);

    expect(drag).not.toBeNull();
    expect(drag[1]).toMatch(/width:\s*24px/);
    expect(drag[1]).toMatch(/min-width:\s*24px/);
    expect(drag[1]).toMatch(/max-width:\s*24px/);
  });
});

// Pinned identity cells: sticky against the pan, opaque so the columns
// Sliding underneath never show through.
describe("table styles 3", () => {
  test("pins identity cells with an opaque background", () => {
    expect.hasAssertions();

    const cell = requireMatch(
      /\.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(cell).not.toBeNull();
    expect(cell[1]).toMatch(/position:\s*sticky/);
    expect(cell[1]).toMatch(/z-index:\s*2/);
    expect(cell[1]).toMatch(/background-color:\s*var\(--surface\)/);
    // The per-column offset is written by the renderer from stickyOffsets().
    // The table scroller is the scrollport for both axes, so native sticky
    // Keeps the cell fixed with no scroll offset folded in.
    expect(cell[1]).toMatch(/left:\s*var\(--table-sticky-left,?\s*0px\)/);
  });
});

describe("table styles 4", () => {
  test("pins identity cells without a per-frame scroll offset", () => {
    expect.hasAssertions();

    const cell = requireMatch(
      /\.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(cell).not.toBeNull();
    expect(cell[1]).not.toMatch(/table-sticky-scroll-x/);
  });
});

// The sticky header owns the top of the table: pinned body cells stay
// Underneath it even though they stack above the scrolling columns.
describe("table styles 5", () => {
  test("pinned header cells stack above the pinned body cells", () => {
    expect.hasAssertions();

    expectCssBlock(/thead \.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/, [
      {
        group: 1,
        patterns: [/z-index:\s*5/, /background-color:\s*var\(--surface-3\)/],
      },
    ]);
    const thead = expectCssBlock(/\nthead\s*\{(?<declarations>[^}]*)\}/),
      theadZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(thead[1])?.[1]);

    expect(theadZ).toBeGreaterThan(2);
  });
});

describe("table styles 6", () => {
  test("the table header sits on the darker prototype surface", () => {
    expect.hasAssertions();

    const head = requireMatch(
      /\.table-shell thead th\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(head).not.toBeNull();
    expect(head[1]).toMatch(/background:\s*var\(--surface-3\)/);
    expect(head[1]).toMatch(/height:\s*40px/);
    expect(head[1]).toMatch(/padding:\s*0\s+12px/);
  });
});

// The thumbnail bubble is absolutely positioned inside the pinned thumbnail
// Cell. A pinned cell is its own stacking context, so without lifting the
// Cell the bubble slips under the catalog number in the same row and under
// The pinned cells of the rows below. The header must stay above it.
// The bubble hangs off the pinned thumbnail cell, so it needs the cell's
// Stacking context lifted above the pinned cells of the rows below it.
describe("table styles 7", () => {
  test("the thumbnail preview clears the pinned columns but not the header", () => {
    expect.hasAssertions();

    const cell = expectCssBlock(
        /\.table-row-link:has\(\.table-thumb-preview\.is-visible\) > \.table-thumb-cell\s*\{(?<declarations>[^}]*)\}/,
      ),
      cellZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(cell[1])?.[1]),
      thead = expectCssBlock(/\nthead\s*\{(?<declarations>[^}]*)\}/),
      theadZ = Number(/z-index:\s*(?<zIndex>\d+)/.exec(thead[1])?.[1]);

    expect(cellZ).toBeGreaterThan(2);
    expect(theadZ).toBeGreaterThan(cellZ);
  });
});

// The edge shadow marks the pinned block while it is panned; at rest the
// Permanent hairline on the last pinned cell is the only separator.
describe("table styles 8", () => {
  test("the pan shadow only exists while the table is horizontally scrolled", () => {
    expect.hasAssertions();

    const rules = requireMatch(
        /[^{}]*\.table-sticky-end::after[^{]*\{[^}]*\}/g,
      ),
      // The resting hairline is one of these rules; the shadow must belong only
      // To the scrolled state.
      shadowRules = rules.filter((rule) => rule.includes("box-shadow:"));

    expect(shadowRules).toHaveLength(1);
    expect(shadowRules[0]).toMatch(/\.table-scroll-x\.is-scrolled-x/);
  });
});

describe("table styles 9", () => {
  test("only the last pinned cell carries a resting hairline", () => {
    expect.hasAssertions();

    const hairline = requireMatch(
      /\.table-sticky-cell\.table-sticky-end::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(hairline).not.toBeNull();
    expect(hairline[1]).toMatch(/position:\s*absolute/);
    expect(hairline[1]).toMatch(/right:\s*0/);
    expect(hairline[1]).toMatch(/background:\s*var\(--border-soft\)/);
    // The control columns inside the pinned block (drag handle, selection,
    // Display order, thumbnail) must not draw their own vertical border.
    expect(styles).not.toMatch(/\.table-sticky-cell::after/);
  });
});

// Row tints are layered over an opaque surface so a hovered or selected
// Pinned cell still blocks the columns panning beneath it.
describe("table styles 10", () => {
  test("row tints keep the pinned cells opaque", () => {
    expect.hasAssertions();

    for (const rule of [
      /\.table-row-link:hover > \.table-sticky-cell[^{]*\{(?<declarations>[^}]*)\}/,
      /\.table-row-link--selected > \.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
      /\.table-row-link--find-current > \.table-sticky-cell\s*\{(?<declarations>[^}]*)\}/,
    ]) {
      const match = requireMatch(rule);

      expect(match).not.toBeNull();
      expect(match[1]).toMatch(/background-color:\s*var\(--surface\)/);
      expect(match[1]).toMatch(/background-image:\s*linear-gradient/);
    }
  });
});

// The row's keyboard ring is drawn inside each cell; pinning must not turn
// It into an outline or clip it at the sticky cell's edge.
describe("table styles 11", () => {
  test("pinned cells keep the row's inset focus ring", () => {
    expect.hasAssertions();

    verifyPinnedCellsKeepTheRowS();
  });
});
