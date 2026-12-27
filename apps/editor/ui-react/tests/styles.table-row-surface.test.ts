import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";
import tableRowSurfaceHelpers from "./styles-table-row-surface.helpers";

const { requireMatch, styles } = stylesSupport,
  {
    verifyASelectedRowKeepsItsTint,
    verifyTheBulkBarFloatsOverThe,
    verifyThePinnedCellsPaintOneTint,
    verifyTheRowCheckboxDrawsFocusAs,
    verifyTheSelectedEdgeSitsOnThe,
  } = tableRowSurfaceHelpers;

describe("table styles 1", () => {
  test("defines the zebra row tint token", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--row-zebra:\s*rgba\(37,\s*40,\s*43,\s*0\.035\)/);
  });
});

describe("table styles 2", () => {
  test("odd rows carry the zebra tint", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.table-row-link--zebra\s*\{\s*background:\s*var\(--row-zebra\)/,
    );
  });
});

// Selected rows sit a shade stronger than the hover wash (0.09 against
// 0.07). The accent edge and the checkbox still carry the selection state.
describe("table styles 3", () => {
  test("the selected row tint is darker than the hover tint", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--row-selected:\s*rgba\(184,\s*0,\s*0,\s*0\.09\)/);
    expect(styles).toMatch(/--accent-soft:\s*rgba\(184,\s*0,\s*0,\s*0\.07\)/);
  });
});

// Selection is painted on the cells and outranks the zebra stripe and the
// Hover/focus/active wash.
describe("table styles 4", () => {
  test("a selected row carries the accent tint", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.table-row-link--selected > td\s*\{\s*background-color:\s*var\(--row-selected\)/,
    );
  });
});

// Interaction states replace the stripe instead of stacking on it, so a
// Hovered or focused striped row matches a plain one and its pinned columns.
// Selection is one of those states.
describe("table styles 5", () => {
  test("interaction states include hover, focus, the keyboard cursor and selection", () => {
    expect.hasAssertions();

    const states = requireMatch(
      /\.table-row-link--zebra:hover,\s*\n[\s\S]*?\{(?<declarations>[^}]*)\}/,
    );

    expect(states).not.toBeNull();
    expect(states[0]).toMatch(/:focus-visible/);
    expect(states[0]).toMatch(/\.table-row-link--focus-within/);
    expect(states[0]).toMatch(/\.table-row-link--active/);
    expect(states[0]).toMatch(/\.table-row-link--selected/);
  });
});

describe("table styles 6", () => {
  test("interaction states drop the zebra stripe to a transparent ground", () => {
    expect.hasAssertions();

    const states = requireMatch(
      /\.table-row-link--zebra:hover,\s*\n[\s\S]*?\{(?<declarations>[^}]*)\}/,
    );

    expect(states).not.toBeNull();
    expect(states[1]).toMatch(/background:\s*transparent/);
  });
});

// A selected row must not lose its wash when the pointer or keyboard cursor
// Arrives: the selection tint stays, while the cursor adds its own ring.
describe("table styles 7", () => {
  test("a selected row keeps its tint on hover, focus and the keyboard cursor", () => {
    expect.hasAssertions();

    verifyASelectedRowKeepsItsTint();
  });
});

// A hovered zebra row must not paint a different tint on the pinned block
// Than on the scrolling cells: the stripe is cleared on the row, so the
// Pinned cells only lay the accent wash over the opaque surface. A stripe
// Repeated here would make hovered striped rows darker than plain ones.
describe("table styles 8", () => {
  test("hover, focus and the cursor share the pinned row's state selectors", () => {
    expect.hasAssertions();

    const pinned = requireMatch(
      /\.table-row-link:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
    );

    expect(pinned).not.toBeNull();
    expect(pinned[0]).toMatch(/:focus-visible/);
    expect(pinned[0]).toMatch(/\.table-row-link--focus-within/);
    expect(pinned[0]).toMatch(/\.table-row-link--active/);
  });
});

describe("table styles 9", () => {
  test("the pinned cells paint one tint and no zebra stripe", () => {
    expect.hasAssertions();

    verifyThePinnedCellsPaintOneTint();
  });
});

// The accent edge marks the row's outer left edge. It lives on the drag
// Cell's `::before`, not the checkbox cell, and the drag cell pins so the
// Edge stays put while the columns pan. The handle paints an opaque surface
// Over the whole cell, so the edge is a pseudo-element stacked above it,
// Outside the interaction rules and never in the way of the drag target.
// Keeping it off `::after` leaves the end-of-block divider untouched on
// Selected rows.
describe("table styles 10", () => {
  test("the selected edge sits on the pinned drag cell above the handle", () => {
    expect.hasAssertions();

    verifyTheSelectedEdgeSitsOnThe();
  });
});

// Keyboard focus on a row checkbox is a halo behind the box, not an offset
// Outline around it. The native control paints a square white background
// Behind its rounded border, so those corners would show as notches inside
// The halo; clipping the control removes them, and the halo is painted on
// The cell because `clip-path` would clip a shadow on the input.
describe("table styles 11", () => {
  test("the row checkbox draws focus as a clipped halo on the cell", () => {
    expect.hasAssertions();

    verifyTheRowCheckboxDrawsFocusAs();
  });
});

// The bulk bar is an overlay, not a layout band: it reserves no flex slot,
// So showing it never pushes the scroller or leaves a gap below the table.
// The shell is its containing block, so the pill stays inside the card.
describe("table styles 12", () => {
  test("the bulk bar floats over the rows inside the table shell", () => {
    expect.hasAssertions();

    verifyTheBulkBarFloatsOverThe();
  });
});
