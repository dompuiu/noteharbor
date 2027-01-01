import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, expectStyleMatches, requireMatch, styles } =
    stylesSupport,
  verifyTheRailReadsItsColoursFrom =
    function verifyTheRailReadsItsColoursFrom(): void {
      expectStyleMatches([/--rail-bg:\s*#2c3a45/]);
      expectCssBlock(/\.sidebar\s*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [
            /background:\s*var\(--rail-bg\)/,
            /color:\s*var\(--rail-fg\)/,
            /border-right:\s*1px solid var\(--rail-line\)/,
          ],
        },
      ]);
      expectCssBlock(/\.sidebar-link\s*\{(?<declarations>[^}]*)\}/, [
        {
          absent: [/rgba\(255/],
          group: 1,
          patterns: [/color:\s*var\(--rail-muted\)/],
        },
      ]);
    };

// The rail is the shell's one dark band. Its colours live in a named
// Token set so the treatment can be retoned in one place; the rules must
// Never hardcode a wash or a surface of their own.

describe("sidebar styles 1", () => {
  test("the rail reads its colours from the rail palette tokens", () => {
    expect.hasAssertions();

    verifyTheRailReadsItsColoursFrom();
  });
});

describe("sidebar styles 2", () => {
  test("defines the collapsed rail and expanded widths", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--sidebar-rail-width:\s*64px/);
    expect(styles).toMatch(/--sidebar-expanded-width:\s*288px/);
    expect(styles).toMatch(
      /\.sidebar\s*\{[^}]*width:\s*var\(--sidebar-rail-width\)/,
    );
  });
});

describe("sidebar styles 3", () => {
  test("expands on hover and on keyboard focus entering the rail", () => {
    expect.hasAssertions();
    // A pinned rail is already expanded, so the overlay widths skip it.
    expect(styles).toMatch(
      /\.sidebar-dock:hover:not\(\.sidebar-dock--pinned\)\s+\.sidebar/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock:has\(:focus-visible\):not\(\.sidebar-dock--pinned\)\s+\.sidebar/,
    );
  });
});

describe("sidebar styles 4", () => {
  test("hangs the links off an indented rule under each group label", () => {
    expect.hasAssertions();

    const links = requireMatch(
      /\.sidebar-group-links\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(links).not.toBeNull();
    expect(links[1]).toMatch(/margin-left:/);
    expect(links[1]).toMatch(/padding-left:/);
    expect(links[1]).toMatch(/border-left:\s*1\.5px\s+solid/);
  });
});

describe("sidebar styles 5", () => {
  test("separates the groups with a rule", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sidebar-group\s*\+\s*\.sidebar-group\s*\{[^}]*border-top:/,
    );
  });
});

describe("sidebar styles 6", () => {
  test("hides the link labels and names on the collapsed rail", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sidebar-dock \.sidebar-link-label,\s*\n?\s*\.sidebar-dock \.sidebar-group-name\s*\{[^}]*display:\s*none/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock \.sidebar-group-links\s*\{[^}]*border-left:\s*0/,
    );
  });
});

// The collapsed rail keeps each category's marker while the name drops away,
// So the sections stay readable as categories rather than anonymous glyphs.
describe("sidebar styles 7", () => {
  test("keeps the category marker visible on the quiet rail when collapsed", () => {
    expect.hasAssertions();

    const marker = requireMatch(
      /\.sidebar-group-ic\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(marker).not.toBeNull();
    expect(marker[1]).toMatch(/background:\s*var\(--rail-marker\)/);
    expect(marker[1]).toMatch(/color:\s*var\(--rail-muted\)/);
    expect(marker[1]).toMatch(/border-radius:\s*50%/);
  });
});

describe("sidebar styles 8", () => {
  test("the collapsed rail hides the category name, not the marker", () => {
    expect.hasAssertions();
    // The name, not the marker, is what hides.
    expect(styles).not.toMatch(
      /\.sidebar-dock \.sidebar-group-label\s*\{[^}]*display:\s*none/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock:not\(\.sidebar-dock--open\):not\(\.sidebar-dock--pinned\):not\(\s*:hover\s*\):not\(:has\(:focus-visible\)\)\s+\.sidebar-group-label[^{]*\{[^}]*justify-content:\s*center/,
    );
  });
});

// Opening the rail must not shift the marker. The label's padding is fixed
// Across states, and only the name toggles, so hover never moves the icon.
describe("sidebar styles 9", () => {
  test("the category marker does not jump when the rail expands", () => {
    expect.hasAssertions();

    const label = requireMatch(
      /\.sidebar-group-label\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(label).not.toBeNull();
    expect(label[1]).toMatch(/padding:\s*10px 9px 6px/);
    // Collapsed keeps that box and only centres within it via justify-content;
    // No rule overrides the label's padding on hover/collapse.
    expect(styles).not.toMatch(
      /\.sidebar-dock:hover \.sidebar-group-label\s*\{[^}]*padding/,
    );
  });
});

describe("sidebar styles 10", () => {
  test("the move buttons hide only on the truly collapsed rail", () => {
    expect.hasAssertions();
    // Hover, keyboard-open and pin must keep the row's move pair in flow; the
    // Collapsed-state rule excludes all three, so it cannot win in expanded
    // States (and needs no later display re-enable).
    expect(styles).toMatch(
      /\.sidebar-dock:not\(\.sidebar-dock--open\):not\(\.sidebar-dock--pinned\):not\(\s*:hover\s*\):not\(:has\(:focus-visible\)\)\s+\.sidebar-row-moves\s*\{[^}]*display:\s*none/,
    );
    expect(styles).not.toMatch(
      /\.sidebar-dock \.sidebar-row-moves\s*\{[^}]*display:\s*none/,
    );
    expect(styles).not.toMatch(/sidebar-reorder-toggle/);
  });
});

describe("sidebar styles 11", () => {
  test("the move buttons reserve space but reveal on row hover or focus", () => {
    expect.hasAssertions();

    expectCssBlock(/\.sidebar-row-moves\s*\{(?<declarations>[^}]*)\}/, [
      {
        group: 1,
        patterns: [/display:\s*inline-flex/, /visibility:\s*hidden/],
      },
    ]);
    expectStyleMatches([
      /\.sidebar-row:is\(:hover, :focus-within\) \.sidebar-row-moves\s*\{[^}]*visibility:\s*visible/,
    ]);
    expectCssBlock(/\.sidebar-move-button\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/width:\s*24px/, /height:\s*24px/] },
    ]);
  });
});

// A focused move arrow already draws the global focus ring. Keeping the cursor
// Ring on its row link or the hover border on the button stacks a second ring
// On the row, so both yield while an arrow holds keyboard focus.
describe("sidebar styles 12", () => {
  test("a focused move arrow drops the row cursor ring", () => {
    expect.hasAssertions();

    expectCssBlock(
      /\.sidebar-row:has\(\.sidebar-move-button:focus-visible\)\s+\.sidebar-link--cursor\s*\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/box-shadow:\s*none/] }],
    );
    expectCssBlock(
      /\.sidebar-row:has\(\.sidebar-move-button:focus-visible\)\s+\.sidebar-link--active\.sidebar-link--cursor\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          group: 1,
          patterns: [/box-shadow:\s*inset 3px 0 0 var\(--rail-accent\)/],
        },
      ],
    );
  });
});

describe("sidebar styles 13", () => {
  test("a focused move arrow keeps a single focus ring", () => {
    expect.hasAssertions();

    expectCssBlock(
      /\.sidebar-move-button:hover:not\(:disabled\):not\(:focus-visible\)\s*\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/border-color:\s*var\(--rail-accent\)/] }],
    );
    expectCssBlock(
      /\.sidebar-move-button:hover:not\(:disabled\),\s*\n?\s*\.sidebar-move-button:focus-visible:not\(:disabled\)\s*\{(?<declarations>[^}]*)\}/,
      [
        {
          absent: [/border-color/],
          group: 1,
          patterns: [/color:\s*var\(--rail-fg\)/],
        },
      ],
    );
  });
});
