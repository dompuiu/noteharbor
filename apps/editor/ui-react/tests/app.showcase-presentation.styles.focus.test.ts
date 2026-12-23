import { describe, expect, test } from "vitest";
import stylesSourceModule from "./support/styles-source";
// `jsdom` cannot evaluate `prefers-reduced-motion`, so the note card's swap
// Motion is pinned here over the stylesheet source: the two faces cross-fade,
// And the reduced-motion block drops that transition (presentation spec §8).

const { styles } = stylesSourceModule,
  requireMatch = function requireMatch(
    pattern: Readonly<RegExp>,
  ): readonly string[] {
    const match = styles.match(pattern);

    if (!match) {
      throw new Error(`Expected the stylesheet to match ${pattern.source}`);
    }

    return match;
  };

describe("showcase note-card flip control", () => {
  test("the flip control pins to the image's bottom-right corner", () => {
    expect.hasAssertions();

    const flip = requireMatch(
      /\n\.showcase-card-flip\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(flip).not.toBeNull();
    expect(flip[1]).toMatch(/position:\s*absolute/);
    expect(flip[1]).toMatch(/right:\s*8px/);
    expect(flip[1]).toMatch(/bottom:\s*8px/);
  });
});

describe("showcase focus: proof frame", () => {
  describe("keyboard focus rules the item instead of drawing a frame ring", () => {
    test("keyboard focus rules the item instead of drawing a frame ring", () => {
      expect.hasAssertions();
      expect(styles).not.toMatch(
        /\.showcase-reorder-cell:has\(:focus-visible\)\s*\{[^}]*box-shadow:\s*inset 0 0 0 2px var\(--accent\)/,
      );
      expect(styles).not.toMatch(/\.showcase-cell-marks/);
    });

    test("keyboard focus draws the proof frame's two rules", () => {
      expect.hasAssertions();

      const top = requireMatch(
          /\n\.showcase-reorder-cell::before\s*\{(?<declarations>[^}]*)\}/,
        ),
        bottom = requireMatch(
          /\n\.showcase-reorder-cell::after\s*\{(?<declarations>[^}]*)\}/,
        );

      expect(top).not.toBeNull();
      expect(bottom).not.toBeNull();
      expect(top[1]).toMatch(/border-top:\s*2px solid var\(--accent\)/);
      expect(bottom[1]).toMatch(/border-bottom:\s*2px solid var\(--accent\)/);
    });
  });

  test("the top rule follows the cell's rounded corners", () => {
    expect.hasAssertions();

    const rule = requireMatch(
        /\n\.showcase-reorder-cell::before\s*\{(?<declarations>[^}]*)\}/,
      ),
      hover = requireMatch(
        /\.showcase-reorder-cell:hover::before\s*\{(?<declarations>[^}]*)\}/,
      );

    expect(rule).not.toBeNull();
    expect(hover).not.toBeNull();
    expect(rule[1]).toMatch(
      /border-radius:\s*var\(--radius-md\) var\(--radius-md\) 0 0/,
    );
    expect(rule[1]).toMatch(/clip-path:\s*inset\(0 100% 0 0\)/);
    expect(hover[1]).toMatch(/clip-path:\s*inset\(0 0 0 0\)/);
  });

  test("the bottom rule mirrors the corner radius and sweeps the other way", () => {
    expect.hasAssertions();

    const bottom = requireMatch(
      /\n\.showcase-reorder-cell::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(bottom).not.toBeNull();
    expect(bottom[1]).toMatch(/bottom:\s*0/);
    expect(bottom[1]).toMatch(
      /border-radius:\s*0 0 var\(--radius-md\) var\(--radius-md\)/,
    );
    expect(bottom[1]).toMatch(/clip-path:\s*inset\(0 0 0 100%\)/);
  });

  test("card focus holds the top rule and completes the bottom rule", () => {
    expect.hasAssertions();

    const frame = requireMatch(
      /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::before,\s*\n?\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(frame).not.toBeNull();
    expect(frame[1]).toMatch(/clip-path:\s*inset\(0 0 0 0\)/);
  });

  test("the frame belongs to the card body, not the cell's other controls", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell:has\(:focus-visible\)::/,
    );
  });

  test("the catalog code turns accent while the card holds focus", () => {
    expect.hasAssertions();

    const code = requireMatch(
      /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)\s+\.showcase-catalog-code\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(code).not.toBeNull();
    expect(code[1]).toMatch(/color:\s*var\(--accent-strong\)/);
  });

  test("the inner card never paints a second ring or wash", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\.showcase-reorder-cell \.showcase-card:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/background:\s*transparent/);
    expect(rule[1]).toMatch(/box-shadow:\s*none/);
  });

  test("the grouping keeps the cell's single frame, never a spine", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(
      /\.showcase-card--grouping\s*\{[^}]*box-shadow:\s*inset 3px 0 0/,
    );
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell \.showcase-card--grouping:focus-visible/,
    );
  });

  test("the ownership footer marks its row instead of tracing a second edge", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\n\.showcase-card-state--footer:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/box-shadow:\s*inset 0 2px 0 var\(--accent\)/);
    expect(rule[1]).toMatch(/background:\s*var\(--accent-soft\)/);
    expect(rule[1]).toMatch(/outline:\s*none/);
    // No semantic fill: focus is a red marker, never a button ground.
    expect(rule[1]).not.toMatch(
      /background:\s*var\(--(?:success|accent-strong)\)/,
    );
  });

  test("the owned footer keeps its state colour while focused", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\n\.showcase-card-state--owned\.showcase-card-state--footer:focus-visible\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/color:\s*var\(--success\)/);
    expect(rule[1]).toMatch(/box-shadow:\s*inset 0 2px 0 var\(--accent\)/);
    expect(rule[1]).not.toMatch(/background:\s*var\(--success\)/);
  });
});
