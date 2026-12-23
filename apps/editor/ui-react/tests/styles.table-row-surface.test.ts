import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
  expectCssBlock,
  expectStyleMatches,
  expectStyleNotMatches,
  requireMatch,
  styles,
} = stylesSupport;

describe("table styles", () => {
  test("defines the zebra row tint token", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--row-zebra:\s*rgba\(37,\s*40,\s*43,\s*0\.035\)/);
  });

  test("odd rows carry the zebra tint", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.table-row-link--zebra\s*\{\s*background:\s*var\(--row-zebra\)/,
    );
  });

  // Selected rows sit a shade stronger than the hover wash (0.09 against
  // 0.07). The accent edge and the checkbox still carry the selection state.
  test("the selected row tint is darker than the hover tint", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--row-selected:\s*rgba\(184,\s*0,\s*0,\s*0\.09\)/);
    expect(styles).toMatch(/--accent-soft:\s*rgba\(184,\s*0,\s*0,\s*0\.07\)/);
  });

  // Selection is painted on the cells and outranks the zebra stripe and the
  // Hover/focus/active wash.
  test("a selected row carries the accent tint", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.table-row-link--selected > td\s*\{\s*background-color:\s*var\(--row-selected\)/,
    );
  });

  // Interaction states replace the stripe instead of stacking on it, so a
  // Hovered or focused striped row matches a plain one and its pinned columns.
  // Selection is one of those states.
  describe("hover, focus, the cursor and selection drop the zebra stripe", () => {
    test("interaction states include hover, focus, the keyboard cursor and selection", () => {
      expect.hasAssertions();

      const states = requireMatch(
        /\.table-row-link--zebra:hover,\s*\n[\s\S]*?\{(?<declarations>[^}]*)\}/,
      );

      expect(states).not.toBeNull();
      expect(states[0]).toMatch(/:focus-visible/);
      expect(states[0]).toMatch(/:has\(:focus-visible\)/);
      expect(states[0]).toMatch(/\.table-row-link--active/);
      expect(states[0]).toMatch(/\.table-row-link--selected/);
    });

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
  test("a selected row keeps its tint on hover, focus and the keyboard cursor", () => {
    expect.hasAssertions();

    expectCssBlock(
      /\.table-row-link--selected:hover > td,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 0,
          patterns: [
            /:focus-visible/,
            /:has\(:focus-visible\)/,
            /\.table-row-link--active/,
          ],
        },
        {
          group: 1,
          patterns: [/background-color:\s*var\(--row-selected\)/],
        },
      ],
    );

    expectCssBlock(
      /\.table-row-link--selected:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      [
        { group: 0, patterns: [/\.table-row-link--active/] },
        {
          group: 1,
          patterns: [
            /background-color:\s*var\(--surface\)/,
            /linear-gradient\(var\(--row-selected\)/,
          ],
        },
      ],
    );
  });

  // A hovered zebra row must not paint a different tint on the pinned block
  // Than on the scrolling cells: the stripe is cleared on the row, so the
  // Pinned cells only lay the accent wash over the opaque surface. A stripe
  // Repeated here would make hovered striped rows darker than plain ones.
  describe("hover, focus and the cursor paint one tint on every cell", () => {
    test("hover, focus and the cursor share the pinned row's state selectors", () => {
      expect.hasAssertions();

      const pinned = requireMatch(
        /\.table-row-link:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      );

      expect(pinned).not.toBeNull();
      expect(pinned[0]).toMatch(/:focus-visible/);
      expect(pinned[0]).toMatch(/:has\(:focus-visible\)/);
      expect(pinned[0]).toMatch(/\.table-row-link--active/);
    });

    test("the pinned cells paint one tint and no zebra stripe", () => {
      expect.hasAssertions();

      const pinned = requireMatch(
        /\.table-row-link:hover > \.table-sticky-cell,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      );

      expect(pinned).not.toBeNull();
      expect(pinned[1]).toMatch(/background-color:\s*var\(--surface\)/);
      expect(pinned[1]).toMatch(
        /linear-gradient\(var\(--accent-soft\),\s*var\(--accent-soft\)\)/,
      );
      expect(pinned[1]).not.toMatch(/--row-zebra/);

      // No state-specific pinned rule may reintroduce the stripe.
      expect(styles).not.toMatch(
        /\.table-row-link--zebra:hover > \.table-sticky-cell/,
      );
    });
  });

  // The accent edge marks the row's outer left edge. It lives on the drag
  // Cell's `::before`, not the checkbox cell, and the drag cell pins so the
  // Edge stays put while the columns pan. The handle paints an opaque surface
  // Over the whole cell, so the edge is a pseudo-element stacked above it,
  // Outside the interaction rules and never in the way of the drag target.
  // Keeping it off `::after` leaves the end-of-block divider untouched on
  // Selected rows.
  test("the selected edge sits on the pinned drag cell above the handle", () => {
    expect.hasAssertions();

    expectCssBlock(/td\.drag-cell\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/position:\s*sticky/] },
    ]);
    expectCssBlock(
      /\.table-row-link--selected > td\.drag-cell::before,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [
            /content:\s*""/,
            /position:\s*absolute/,
            /inset:\s*0/,
            /z-index:\s*1/,
            /pointer-events:\s*none/,
          ],
        },
      ],
    );
    expectCssBlock(
      /\.table-row-link--selected > td\.drag-cell::before\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [
            /linear-gradient\(var\(--accent\),\s*var\(--accent\)\)\s*left\s*\/\s*3px\s+100%/,
          ],
        },
      ],
    );
    expectStyleNotMatches([
      /\.table-row-link--selected > td\.drag-cell::after/,
    ]);
    expectStyleMatches([
      /\.table-sticky-cell\.table-sticky-end::after\s*\{[^}]*right:\s*0;[^}]*width:\s*1px;[^}]*background:\s*var\(--border-soft\)/,
    ]);
    expectStyleNotMatches([
      /\.table-sticky-cell::after\s*\{/,
      /\.table-sticky-lead/,
    ]);
  });

  // Keyboard focus on a row checkbox is a halo behind the box, not an offset
  // Outline around it. The native control paints a square white background
  // Behind its rounded border, so those corners would show as notches inside
  // The halo; clipping the control removes them, and the halo is painted on
  // The cell because `clip-path` would clip a shadow on the input.
  test("the row checkbox draws focus as a clipped halo on the cell", () => {
    expect.hasAssertions();

    expectCssBlock(
      /\.table-sticky-cell\.align-center > input\[type="checkbox"\]\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [/clip-path:\s*inset\(0 round 4px\)/, /z-index:\s*1/],
        },
      ],
    );
    expectCssBlock(
      /\.table-sticky-cell\.align-center:has\(> input\[type="checkbox"\]\)\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [/line-height:\s*0/, /cursor:\s*pointer/],
        },
      ],
    );
    expectCssBlock(
      /\.table-sticky-cell\.align-center > input\[type="checkbox"\]:focus-visible\s*\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/outline:\s*none/] }],
    );
    expectCssBlock(
      /\.table-sticky-cell\.align-center:has\(\s*>\s*input\[type="checkbox"\]:focus-visible\s*\)::before\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [
            /position:\s*absolute/,
            /background:\s*var\(--accent-halo\)/,
            /pointer-events:\s*none/,
          ],
        },
      ],
    );
  });

  // The bulk bar is an overlay, not a layout band: it reserves no flex slot,
  // So showing it never pushes the scroller or leaves a gap below the table.
  // The shell is its containing block, so the pill stays inside the card.
  test("the bulk bar floats over the rows inside the table shell", () => {
    expect.hasAssertions();

    expectStyleMatches([
      /\.table-shell\s*\{[^}]*position:\s*relative/,
      /\.table-shell\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column/,
    ]);
    expectCssBlock(/\.table-bulk-bar\s*\{(?<declarations>[^}]*)\}/, [
      {
        group: 1,
        patterns: [
          /position:\s*absolute/,
          /bottom:/,
          /left:\s*50%/,
          /transform:\s*translateX\(-50%\)/,
        ],
      },
    ]);
    expectCssBlock(/\.table-bulk-bar-separator\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/width:\s*1px/] },
    ]);
    expectCssBlock(
      /\.table-bulk-bar \.table-bulk-bar-clear\s*\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/width:\s*30px/, /padding:\s*0/] }],
    );
  });
});
