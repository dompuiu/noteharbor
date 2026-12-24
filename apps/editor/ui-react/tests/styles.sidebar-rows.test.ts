import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { requireMatch, styles } = stylesSupport,
  verifyNamesBeyondTheFixedRailStillPart1 =
    function verifyNamesBeyondTheFixedRailStillPart1(): void {
      // The expanded rail never grows past 288px, so a long name ellipsises
      // Inside the row. Every level of the flex chain into the label must be
      // Allowed to shrink — a flex item keeps `min-width: auto` (content-sized,
      // No shrinking) unless overridden.
      const label = requireMatch(
        /\.sidebar-link-label\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(label).not.toBeNull();
      expect(label[1]).toMatch(/min-width:\s*0/);
      expect(label[1]).toMatch(/overflow:\s*hidden/);
      expect(label[1]).toMatch(/text-overflow:\s*ellipsis/);
    },
  verifyNamesBeyondTheFixedRailStillPart2 =
    function verifyNamesBeyondTheFixedRailStillPart2(): void {
      // The flex chain into the label must be allowed to shrink.
      const row = requireMatch(/\.sidebar-row\s*\{(?<declarations>[^}]*)\}/);

      expect(row).not.toBeNull();
      expect(row[1]).toMatch(/min-width:\s*0/);
    },
  verifyNamesBeyondTheFixedRailStill =
    function verifyNamesBeyondTheFixedRailStill(): void {
      verifyNamesBeyondTheFixedRailStillPart1();
      verifyNamesBeyondTheFixedRailStillPart2();
    };

describe("sidebar styles 1", () => {
  test("the grip appears on row hover or focus in the item icon's slot", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.sidebar-ic--grip\s*\{[^}]*display:\s*none/);
    expect(styles).toMatch(
      /\.sidebar-row:is\(:hover, :focus-within\) \.sidebar-ic--item\s*\{[^}]*display:\s*none/,
    );
    expect(styles).toMatch(
      /\.sidebar-row:is\(:hover, :focus-within\) \.sidebar-ic--grip\s*\{[^}]*display:\s*grid/,
    );
  });
});

describe("sidebar styles 2", () => {
  test("reorderable rows mark the drop edge like the links do", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sidebar-row--drop-before\s*\{[^}]*box-shadow:\s*inset 0 2px 0 0 var\(--rail-accent\)/,
    );
    expect(styles).toMatch(
      /\.sidebar-row--drop-after\s*\{[^}]*box-shadow:\s*inset 0 -2px 0 0 var\(--rail-accent\)/,
    );
  });
});

describe("sidebar styles 3", () => {
  test("names beyond the fixed rail still truncate with an ellipsis", () => {
    expect.hasAssertions();

    verifyNamesBeyondTheFixedRailStill();
  });
});

describe("sidebar styles 4", () => {
  test("long names never widen the expanded rail", () => {
    expect.hasAssertions();

    // The overlay rail is fixed at 288px: a long name ellipsises inside its
    // Row rather than widening the overlay over the table.
    const expanded = requireMatch(
      /\.sidebar-dock:hover:not\(\.sidebar-dock--pinned\) \.sidebar,\s*\n?\s*\.sidebar-dock:has\(:focus-visible\):not\(\.sidebar-dock--pinned\) \.sidebar\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(expanded).not.toBeNull();
    expect(expanded[1]).toMatch(/width:\s*var\(--sidebar-expanded-width\)/);
  });
});

describe("sidebar styles 5", () => {
  test("no rail rule sizes to content or past the token", () => {
    expect.hasAssertions();
    // `--sidebar-expanded-width` is the single width knob at every rail
    // State, so a reintroduced intrinsic size or 480px cap fails here even
    // If it lands on a different selector.
    expect(styles).not.toMatch(/max\(var\(--sidebar-expanded-width\)/);
    expect(styles).not.toMatch(/max-width:\s*480px/);
    // Keyword interpolation is a Chromium-only crutch the rail no longer needs.
    expect(styles).not.toMatch(/interpolate-size\s*:/);
  });
});

describe("sidebar styles 6", () => {
  test("reorderable rows grab the cursor for dragging", () => {
    expect.hasAssertions();

    const row = requireMatch(/\.sidebar-row\s*\{(?<declarations>[^}]*)\}/);

    expect(row).not.toBeNull();
    expect(row[1]).toMatch(/cursor:\s*grab/);
  });
});

describe("sidebar styles 7", () => {
  test("row wrappers span the links block like the links do", () => {
    expect.hasAssertions();

    // The links block keeps the collapsed rail's `align-items: center`.
    // Plain links are immune via their own `width: 100%`; the row wrapper
    // Needs the same, or it shrink-wraps and centres itself instead of
    // Lining up with the links.
    const row = requireMatch(/\.sidebar-row\s*\{(?<declarations>[^}]*)\}/);

    expect(row).not.toBeNull();
    expect(row[1]).toMatch(/width:\s*100%/);
  });
});

describe("sidebar styles 8", () => {
  test("the rail width transition carries no interpolate-size hint", () => {
    expect.hasAssertions();

    // Both ends of the transition are pixel lengths now, so WebKit animates
    // The rail like every other WebView. `interpolate-size` is a Chromium-only
    // Crutch for keyword widths and must not come back.
    const sidebar = requireMatch(/\.sidebar\s*\{(?<declarations>[^}]*)\}/);

    expect(sidebar).not.toBeNull();
    expect(sidebar[1]).toMatch(/transition:[\s\S]*?width 0\.18s/);
    expect(sidebar[1]).not.toMatch(/interpolate-size\s*:/);
  });
});

describe("sidebar styles 9", () => {
  test("the expanding labels fade and slide in", () => {
    expect.hasAssertions();
    // The rail's width is fixed, so the labels carry the expand motion.
    expect(styles).toMatch(/@keyframes\s+sidebar-label-in/);

    const expandedLabels = requireMatch(
      /\.sidebar-dock:hover \.sidebar-link-label,[\s\S]*?\{(?<declarations>[^}]*)\}/,
    );

    expect(expandedLabels).not.toBeNull();
    expect(expandedLabels[1]).toMatch(/animation:\s*sidebar-label-in/);
  });
});

describe("sidebar styles 10", () => {
  test("the keyboard-open class expands the rail like hover and focus", () => {
    expect.hasAssertions();

    // Keyboard navigation holds the rail open through a React-owned class,
    // Not through `:has(:focus-visible)` alone: the class cannot flicker
    // Between key presses, so the labels keep one steady computed style.
    const open = requireMatch(
      /\.sidebar-dock\.sidebar-dock--open:not\(\.sidebar-dock--pinned\) \.sidebar\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(open).not.toBeNull();
    expect(open[1]).toMatch(/width:\s*var\(--sidebar-expanded-width\)/);
  });
});
