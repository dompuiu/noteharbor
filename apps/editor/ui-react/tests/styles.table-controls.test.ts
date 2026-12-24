import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectRing, requireMatch, styles } = stylesSupport,
  verifyTheFilterFieldAndTheMenuPart1 =
    function verifyTheFilterFieldAndTheMenuPart1(): void {
      const field = requireMatch(
        /^\.table-filter-field:focus-visible\s*\{(?<declarations>[^}]*)\}/m,
      );

      expect(field).not.toBeNull();
      expect(field[1]).toMatch(/outline-offset:\s*2px/);
    },
  verifyTheFilterFieldAndTheMenuPart2 =
    function verifyTheFilterFieldAndTheMenuPart2(): void {
      const item = requireMatch(
        /^\.row-actions-menu-item:focus-visible\s*\{(?<declarations>[^}]*outline[^}]*)\}/m,
      );

      expect(item).not.toBeNull();

      expectRing(item[1]);

      expect(item[1]).not.toMatch(/outline:\s*none/);
    },
  verifyTheFilterFieldAndTheMenu =
    function verifyTheFilterFieldAndTheMenu(): void {
      verifyTheFilterFieldAndTheMenuPart1();
      verifyTheFilterFieldAndTheMenuPart2();
    },
  verifyCheckboxInput = function verifyCheckboxInput(name: string): void {
    const input = requireMatch(
      new RegExp(`^\\.${name} input:focus-visible\\s*\\{([^}]*)\\}`, "m"),
    );

    expect(input, name).not.toBeNull();
    expect(input[1], name).toMatch(/outline:\s*none/);
  },
  verifyCheckboxRow = function verifyCheckboxRow(name: string): void {
    const row = requireMatch(
      new RegExp(
        `^\\.${name}:has\\(input:focus-visible\\)\\s*\\{([^}]*)\\}`,
        "m",
      ),
    );

    expect(row, name).not.toBeNull();

    expectRing(row[1], name);

    verifyCheckboxInput(name);
  },
  verifyTheCheckboxRowsRingTheWhole =
    function verifyTheCheckboxRowsRingTheWhole(): void {
      verifyCheckboxRow("table-columns-option");
      verifyCheckboxRow("bulk-ownership-option");
    },
  verifyTheDragHandleRestsReadableAnd =
    function verifyTheDragHandleRestsReadableAnd(): void {
      const base = requireMatch(/^\.drag-handle\s*\{(?<declarations>[^}]*)\}/m);

      expect(base).not.toBeNull();
      expect(base[1]).toMatch(/color:\s*var\(--text-muted\)/);

      {
        const rowState = requireMatch(
          /:is\([\s\S]*?\.named-record-row--focused\s*\)\s*\.drag-handle-dots\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(rowState).not.toBeNull();
        expect(rowState[1]).toMatch(/color:\s*var\(--text\)/);
      }

      expect(styles).not.toMatch(/\.drag-handle:hover \.drag-handle-dots/);
    };

// The polish pass rings every table control on the same 2px accent at a 2px
// Offset, so keyboard focus reads the same wherever it lands. `jsdom` cannot
// Resolve `:has()` or `:focus-visible`, so the contract is pinned over the
// Source.

describe("table control focus and motion 1", () => {
  test("the find bar rings itself while its field has focus", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      /^\.table-find-bar:has\(\.table-find-input:focus-visible\)\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/border-color:\s*var\(--accent\)/);

    expectRing(ring[1]);

    // The old rule lit the bar for any child control, ring or not.
    expect(styles).not.toMatch(/\.table-find-bar:focus-within/);
  });
});

describe("table control focus and motion 2", () => {
  test("the scoped field takes the true ring instead of a soft glow", () => {
    expect.hasAssertions();

    const ring = requireMatch(
      /^\.table-search--scoped:has\(\.table-search-input:focus-visible\)\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(ring).not.toBeNull();
    expect(ring[1]).toMatch(/border-color:\s*var\(--accent\)/);

    expectRing(ring[1]);

    expect(ring[1]).toMatch(/box-shadow:\s*none/);
    expect(styles).not.toMatch(/\.table-search--scoped:focus-within/);
  });
});

describe("table control focus and motion 3", () => {
  test("the filter field and the menu rows share the 2px offset", () => {
    expect.hasAssertions();

    verifyTheFilterFieldAndTheMenu();
  });
});

describe("table control focus and motion 4", () => {
  test("the checkbox rows ring the whole row, not the 15px control", () => {
    expect.hasAssertions();

    verifyTheCheckboxRowsRingTheWhole();
  });
});

// The grip rests in a tone that clears 4.5:1 on the rail's own ground; its
// Row state still strengthens to ink, and hovering the row is that state.
describe("table control focus and motion 5", () => {
  test("the drag handle rests readable and strengthens with its row", () => {
    expect.hasAssertions();

    verifyTheDragHandleRestsReadableAnd();
  });
});

describe("table control focus and motion 6", () => {
  test("the sort, tag and row-menu motion stops under reduced motion", () => {
    expect.hasAssertions();
    // The media block that owns the table's grip is the one checked: the exact
    // Selector list and its `transition: none` cannot be satisfied by a
    // Mention in a comment or by another screen's block.
    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.sort-chevron,\s*\n\s*\.tag-suggestions-toggle svg,\s*\n\s*\.row-menu-btn \{\s*\n\s*transition: none;\s*\n\s*\}/,
    );
  });
});

// Gate 67 flags uppercase and tracked micro-type. The table span keeps only
// The eight recorded labels; these two were the last unsanctioned pair, so no
// Rule here may reintroduce them.

describe("table micro-type 1", () => {
  test("the / keycap borrows its look from the frame, not from tracking", () => {
    expect.hasAssertions();

    const hint = requireMatch(
      /^\.table-search--scoped \.table-search-hint\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(hint).not.toBeNull();
    expect(hint[1]).not.toMatch(/letter-spacing/);
    expect(hint[1]).not.toMatch(/text-transform/);
  });
});

describe("table micro-type 2", () => {
  test("the bulk panel label speaks in sentence case", () => {
    expect.hasAssertions();

    const label = requireMatch(
      /^\.bulk-panel-label\s*\{(?<declarations>[^}]*)\}/m,
    );

    expect(label).not.toBeNull();
    expect(label[1]).toMatch(/font-size:\s*0\.78rem/);
    expect(label[1]).toMatch(/font-weight:\s*700/);
    expect(label[1]).not.toMatch(/letter-spacing/);
    expect(label[1]).not.toMatch(/text-transform/);
  });
});
