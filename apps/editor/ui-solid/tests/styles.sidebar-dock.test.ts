import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, expectStyleMatches, requireMatch, styles } =
    stylesSupport,
  verifyTheCollapsedMarkOverlaysTheGlyph =
    function verifyTheCollapsedMarkOverlaysTheGlyph(): void {
      const mark = requireMatch(
        /\.sidebar-link-mark\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(mark).not.toBeNull();
      expect(mark[1]).toMatch(/position:\s*absolute/);

      {
        const link = requireMatch(
          /\.sidebar-dock \.sidebar-link\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(link).not.toBeNull();
        expect(link[1]).not.toMatch(/flex-direction:\s*column/);
      }
    };

describe("sidebar styles 1", () => {
  test("the keyboard-open class shows the labels with the entrance", () => {
    expect.hasAssertions();

    const labels = requireMatch(
      /\.sidebar-dock\.sidebar-dock--open \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
    );

    expect(labels).not.toBeNull();
    expect(labels[1]).toMatch(/display:\s*block/);
    expect(labels[1]).toMatch(/animation:\s*sidebar-label-in/);
  });
});

describe("sidebar styles 2", () => {
  test("the collapsed-rail rules yield to the keyboard-open class", () => {
    expect.hasAssertions();
    // The centred collapsed-rail rules must not match while keyboard-open
    // (or pinned), or they would fight the open layout whenever focus
    // Visibility flickers between key presses.
    expect(styles).toMatch(
      /\.sidebar-dock:not\(\.sidebar-dock--open\):not\(\.sidebar-dock--pinned\):not\(\s*:hover\s*\):not\(:has\(:focus-visible\)\)\s+\.sidebar-link--cursor/,
    );
  });
});

describe("sidebar styles 3", () => {
  test("the cursor link is ringed so focus is visible", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sidebar-link--cursor\s*\{[^}]*box-shadow:\s*inset 0 0 0 1\.5px var\(--rail-accent\)/,
    );
  });
});

describe("sidebar styles 4", () => {
  test("the cursor ring replaces the default focus outline", () => {
    expect.hasAssertions();
    // Every cursor stop already draws its own ring, so the global
    // :focus-visible outline would double it. The outline is dropped only on
    // Cursor stops; a plain Tab focus keeps the browser outline.
    expect(styles).toMatch(/\.sidebar-link--cursor:focus-visible/);
    expect(styles).toMatch(/\.sidebar-pin--cursor:focus-visible/);
    expect(styles).toMatch(/outline:\s*none/);
  });
});

describe("sidebar styles 5", () => {
  test("the reduced-motion block drops the sidebar transition", () => {
    expect.hasAssertions();

    const block = requireMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/\.sidebar[\s,{]/);
    expect(block[1]).toMatch(/transition:\s*none/);
  });
});

describe("sidebar styles 6", () => {
  test("the reduced-motion block drops the pinned label entrance too", () => {
    expect.hasAssertions();

    const block = requireMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/sidebar-dock--pinned \.sidebar-link-label/);
  });
});
// Collapsed, every collection and showcase row carries a second line of
// Identity under its shared glyph: the note count in tabular figures, or
// The name's initials. The expanding rail swaps it for the readable name.

describe("sidebar styles 7", () => {
  test("the collapsed identity mark uses tabular figures and yields to the name", () => {
    expect.hasAssertions();

    expectCssBlock(/\.sidebar-link-mark\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/font-variant-numeric:\s*tabular-nums/] },
    ]);
    expectCssBlock(
      /\.sidebar-dock \.sidebar-link-mark\s*\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/display:\s*block/] }],
    );
    expectCssBlock(
      /\.sidebar-dock:hover \.sidebar-link-mark,[\s\S]*?\{(?<declarations>[^}]*)\}/,
      [{ group: 1, patterns: [/display:\s*none/] }],
    );
    expectStyleMatches([
      /\.sidebar-dock.sidebar-dock--open \.sidebar-link-mark/,
    ]);
  });
});
// The mark overlays the glyph instead of sharing its column, so the rail's
// Rows keep one height and never jump as hover or focus swaps the mark for
// The name.

describe("sidebar styles 8", () => {
  test("the collapsed mark overlays the glyph instead of growing the row", () => {
    expect.hasAssertions();

    verifyTheCollapsedMarkOverlaysTheGlyph();
  });
});
// The pin holds the expanded rail in flow: the dock and the rail take the
// 288px width, so the table reflows beside them instead of being overlaid.

describe("sidebar styles 9", () => {
  test("the pin holds the rail in flow at the expanded width", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sidebar-dock--pinned\s*\{[^}]*width:\s*var\(--sidebar-expanded-width\)/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock\.sidebar-dock--pinned \.sidebar\s*\{[^}]*width:\s*var\(--sidebar-expanded-width\)/,
    );
  });
});

describe("sidebar styles 10", () => {
  test("a pinned rail shows the labels without hover or focus", () => {
    expect.hasAssertions();

    const labels = requireMatch(
      /\.sidebar-dock--pinned \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
    );

    expect(labels).not.toBeNull();
    expect(labels[0]).toMatch(/\.sidebar-group-name/);
    expect(labels[1]).toMatch(/display:\s*block/);
    expect(styles).toMatch(
      /\.sidebar-dock--pinned \.sidebar-pin\s*\{[^}]*display:\s*inline-flex/,
    );
  });
});

describe("sidebar styles 11", () => {
  test("focus leaving the hovered rail suppresses hover until re-entry", () => {
    expect.hasAssertions();

    expect(styles).toMatch(
      /\.sidebar-dock\.sidebar-dock--hover-closed:not\(\.sidebar-dock--open\):not\(\s*\.sidebar-dock--pinned\s*\)\s+\.sidebar\s*\{[^}]*width:\s*var\(--sidebar-rail-width\)/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock\.sidebar-dock--hover-closed:not\(\.sidebar-dock--open\):not\(\s*\.sidebar-dock--pinned\s*\)\s+\.sidebar-link-label/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock\.sidebar-dock--hover-closed:not\(\.sidebar-dock--open\):not\(\s*\.sidebar-dock--pinned\s*\)\s+\.sidebar-pin\s*\{[^}]*display:\s*none/,
    );
  });
});

describe("sidebar styles 12", () => {
  test("hover focus suppresses the ring until a key clears the class", () => {
    expect.hasAssertions();

    expect(styles).toMatch(
      /\.sidebar-dock--hover-focus \.sidebar-link:focus-visible,\s*\n?\.sidebar-dock--hover-focus \.sidebar-pin:focus-visible\s*\{[^}]*outline:\s*none/,
    );
    expect(styles).toMatch(
      /\.sidebar-dock--hover-focus \.sidebar-link--pending:focus-visible\s*\{[^}]*outline:\s*1px dashed/,
    );
  });
});
