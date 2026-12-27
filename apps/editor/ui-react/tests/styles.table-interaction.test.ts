import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, requireMatch, styles } = stylesSupport,
  verifyPressingTheHandleMarksTheGrip =
    function verifyPressingTheHandleMarksTheGrip(): void {
      const active = requireMatch(
        /\.drag-handle:active\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(active).not.toBeNull();
      expect(active[1]).toMatch(/cursor:\s*grabbing/);

      {
        const dots = requireMatch(
          /\.drag-handle:active \.drag-handle-dots\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(dots).not.toBeNull();
        expect(dots[1]).toMatch(/color:\s*var\(--accent-strong\)/);
      }
    },
  verifyTheNewTableMotionRespectsReduced =
    function verifyTheNewTableMotionRespectsReduced(): void {
      const reduce = requireMatch(
        /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
      );

      expect(reduce).not.toBeNull();

      for (const selector of [
        ".drag-handle",
        ".drag-handle-dots",
        ".table-row-link--dragging",
        ".named-record-row",
      ]) {
        expect(reduce[1]).toContain(selector);
      }

      expect(reduce[1]).toMatch(/transition:\s*none/);
    },
  namedDragCellPatterns =
    function namedDragCellPatterns(): readonly Readonly<RegExp>[] {
      return [
        /content:\s*""/,
        /position:\s*absolute/,
        /inset:\s*0/,
        /inset 0 1px 0 var\(--accent\)/,
        /inset 0 -1px 0 var\(--accent\)/,
        /inset 1px 0 0 var\(--accent\)/,
        /pointer-events:\s*none/,
        /z-index:\s*1/,
      ];
    },
  verifyTheNamedRecordsDragCellRepaints =
    function verifyTheNamedRecordsDragCellRepaints(): void {
      expectCssBlock(
        /\.named-record-row:focus-visible > td\.named-records-drag-cell::before,[\s\S]*?\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 0,
            patterns: [/:has\(:focus-visible\)/, /\.named-record-row--focused/],
          },
          {
            group: 1,
            patterns: namedDragCellPatterns(),
          },
        ],
      );
    };

// The handle fills its whole cell in every defined state. Focusing a row
// Used to inset and round it, which made it narrower and shorter than the
// Handle on the rows around it.

describe("table styles 1", () => {
  test("the drag handle keeps its full size and square shape", () => {
    expect.hasAssertions();

    // The base handle fills the cell and stays square; no row state may
    // Override that with an inset or a rounded corner.
    const base = requireMatch(/^\.drag-handle\s*\{(?<declarations>[^}]*)\}/m);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/inset:\s*0/);
    expect(base[1]).toMatch(/border-radius:\s*0/);
    // The base handle must not open a stacking context that would cover the
    // Ring painted above it (see the next test).
    expect(base[1]).not.toMatch(/z-index/);
  });
});

describe("table styles 2", () => {
  test("row states never resize or round the drag handle", () => {
    expect.hasAssertions();

    expect(styles).not.toMatch(
      /\.(?:table-row-link|named-record-row)[^{}]*\.drag-handle[^{]*\{[^}]*(?:inset:|border-radius)/,
    );
    // A selected row is one of those states: its accent edge replaces the
    // Handle shape, it does not round or inset it.
    expect(styles).not.toMatch(
      /\.table-row-link--selected[^{}]*\.drag-handle[^{]*\{[^}]*(?:inset:|border-radius)/,
    );
  });
});

// A drag begins with a press. Without this the press can start a text
// Selection across the row before the browser claims the gesture, which
// Paints a blue smear over the grip the user is holding.
describe("table styles 3", () => {
  test("the handle never starts a text selection", () => {
    expect.hasAssertions();

    const base = requireMatch(/^\.drag-handle\s*\{(?<declarations>[^}]*)\}/m);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/user-select:\s*none/);
    expect(base[1]).toMatch(/-webkit-user-select:\s*none/);
  });
});

// The grab is the one direct-manipulation moment in the table, so it gets
// Its own mark: pressing the handle takes the grip to the accent instead of
// Leaving it on the resting tone.
describe("table styles 4", () => {
  test("pressing the handle marks the grip", () => {
    expect.hasAssertions();

    verifyPressingTheHandleMarksTheGrip();
  });
});

// The lift sets the row to a third opacity; without a transition the row
// Blinks out of the list instead of fading. The transition has to sit where
// Nothing later overrides it, which is why the collections table carries it
// On the base row rule and the table row carries it on its dragging rule
// (the plain row has no transition, so pruning a stripe stays instant).
describe("table styles 5", () => {
  test("a lifted row fades rather than blinking", () => {
    expect.hasAssertions();

    expectCssBlock(/\.table-row-link--dragging\s*\{(?<declarations>[^}]*)\}/, [
      {
        group: 1,
        patterns: [/opacity:\s*0\.38/, /transition:\s*opacity 0\.12s ease/],
      },
    ]);
    expectCssBlock(/^\.named-record-row\s*\{(?<declarations>[^}]*)\}/m, [
      { group: 1, patterns: [/opacity 0\.12s ease/] },
    ]);
    expectCssBlock(
      /\.named-record-row--dragging\s*\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/opacity:\s*0\.38/] }],
    );
  });
});

// The grip is the same control in both tables, so it is the same size in
// Both: one 24px column, expressed once per table and kept equal here.
describe("table styles 6", () => {
  test("both tables give the reorder rail the same 24px column", () => {
    expect.hasAssertions();

    const table = expectCssBlock(/\.drag-cell\s*\{(?<declarations>[^}]*)\}/),
      named = expectCssBlock(
        /\.named-records-table td\.named-records-drag-cell\s*\{(?<declarations>[^}]*)\}/,
      );
    for (const property of ["width", "min-width", "max-width"]) {
      expect(table[1]).toMatch(new RegExp(`${property}:\\s*24px`));
    }
    for (const property of ["width", "min-width", "max-width"]) {
      expect(named[1]).toMatch(new RegExp(`${property}:\\s*24px`));
    }

    expect(named[1]).not.toMatch(/26px/);
  });
});

// Decoration, not state: under a reduced-motion preference the grip's tone
// And the dragged row's fade land in a single frame.
describe("table styles 7", () => {
  test("the new table motion respects reduced-motion", () => {
    expect.hasAssertions();

    verifyTheNewTableMotionRespectsReduced();
  });
});

// The insertion line is the row's edge, not a dash floating in the middle of
// The handle: no side margin, so it starts where the row starts.
describe("table styles 8", () => {
  test("the drop marker starts at the row edge", () => {
    expect.hasAssertions();

    const line = requireMatch(
      /\.table-drop-placeholder-line\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(line).not.toBeNull();
    expect(line[1]).toMatch(/margin:\s*0;/);
  });
});

// The handle's opaque fill hides the drag cell's own inset shadow, so the
// Cell's share of the row ring has to be painted above the handle.
describe("table styles 9", () => {
  test("the drag cell repaints the row ring on focus and the keyboard cursor", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      /\.table-row-link:focus-visible > td\.drag-cell::before,[^{]*\{(?<declarations>[^}]*box-shadow[^}]*)\}/,
    );

    expect(ring).not.toBeNull();
    expect(ring[0]).toMatch(/\.table-row-link--focus-within/);
    expect(ring[0]).toMatch(/\.table-row-link--active/);
  });
});

describe("table styles 10", () => {
  test("the drag cell paints the row ring's inset edges", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      /\.table-row-link:focus-visible > td\.drag-cell::before,[^{]*\{(?<declarations>[^}]*box-shadow[^}]*)\}/,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/inset 0 1px 0 var\(--accent\)/);
    expect(ring[1]).toMatch(/inset 0 -1px 0 var\(--accent\)/);
    expect(ring[1]).toMatch(/inset 1px 0 0 var\(--accent\)/);
  });
});

// The collections table has the same reorder handle and needs the same
// Treatment; keep the two from drifting apart.
describe("table styles 11", () => {
  test("the named-records drag cell repaints its row ring above the handle", () => {
    expect.hasAssertions();

    verifyTheNamedRecordsDragCellRepaints();
  });
});

// Scanning: alignment comes from the column model, so the stylesheet owns
// The three hooks and the cells carry the model's choice. Numbers line up
// Through tabular figures rather than centred text.
describe("table styles 12", () => {
  test("text aligns left, numbers and columns follow the column model", () => {
    expect.hasAssertions();

    const base = requireMatch(/th,\s*td\s*\{(?<declarations>[^}]*)\}/);

    expect(base).not.toBeNull();
    expect(base[1]).toMatch(/text-align:\s*left/);
    expect(base[1]).toMatch(/font-variant-numeric:\s*tabular-nums/);

    expect(styles).toMatch(/\.align-left\s*\{\s*text-align:\s*left/);
    expect(styles).toMatch(/\.align-right\s*\{\s*text-align:\s*right/);
  });
});

describe("table styles 13", () => {
  test("the center alignment and sort pull finish the alignment hooks", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.align-center\s*\{\s*text-align:\s*center/);
    // The sort control hugs its label, so the column's alignment is carried by
    // The cell's text-align plus a compensating pull on the label's own edge.
    expect(styles).toMatch(
      /\.align-right \.sort-button\s*\{\s*margin-right:\s*-6px;\s*margin-left:\s*0/,
    );
  });
});
