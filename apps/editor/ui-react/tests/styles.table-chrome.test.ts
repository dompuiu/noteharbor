import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
    expectAtRule,
    expectCssBlock,
    expectStyleMatches,
    requireMatch,
    styles,
  } = stylesSupport,
  verifyTheFooterHintSitsOutsideThePart1 =
    function verifyTheFooterHintSitsOutsideThePart1(): void {
      expectCssBlock(/\.table-footer-hint\s*\{(?<declarations>[^}]*)\}/, [
        {
          absent: [/position:\s*absolute/, /border-top/],
          group: 1,
          patterns: [
            /flex:\s*0\s+0\s+auto/,
            /white-space:\s*nowrap/,
            /justify-content:\s*space-between/,
          ],
        },
      ]);
    },
  verifyTheFooterHintSitsOutsideThePart2 =
    function verifyTheFooterHintSitsOutsideThePart2(): void {
      expectCssBlock(/^\.table-footer-summary\s*\{(?<declarations>[^}]*)\}/m, [
        {
          absent: [/clip:\s*rect/],
          group: 1,
          patterns: [
            /flex:\s*1\s+1\s+280px/,
            /min-width:\s*0/,
            /white-space:\s*normal/,
            /overflow-wrap:\s*anywhere/,
            /font-variant-numeric:\s*tabular-nums/,
          ],
        },
      ]);
    },
  verifyTheFooterHintSitsOutsideThePart3 =
    function verifyTheFooterHintSitsOutsideThePart3(): void {
      expectCssBlock(/^\.table-footer-right\s*\{(?<declarations>[^}]*)\}/m, [
        {
          group: 1,
          patterns: [
            /display:\s*flex/,
            /flex:\s*0\s+0\s+auto/,
            /margin-left:\s*auto/,
          ],
        },
      ]);
    },
  verifyTheFooterHintSitsOutsideThe =
    function verifyTheFooterHintSitsOutsideThe(): void {
      verifyTheFooterHintSitsOutsideThePart1();
      verifyTheFooterHintSitsOutsideThePart2();
      verifyTheFooterHintSitsOutsideThePart3();
    },
  verifySortButtonsTintWithAccentSoftPart1 =
    function verifySortButtonsTintWithAccentSoftPart1(): void {
      expectCssBlock(
        /\.sort-button:focus-visible\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /background:\s*var\(--accent-soft\)/,
              /color:\s*var\(--accent-strong\)/,
            ],
          },
        ],
      );
      expectStyleMatches([
        /\.sort-button:focus-visible\s+\.sort-chevron\s*\{\s*opacity:\s*0\.45/,
        /\.sort-button--active:focus-visible\s+\.sort-chevron\s*\{\s*opacity:\s*1/,
      ]);
    },
  verifySortButtonsTintWithAccentSoftPart2 =
    function verifySortButtonsTintWithAccentSoftPart2(): void {
      expect(
        styles.indexOf(".sort-button--active:focus-visible .sort-chevron"),
      ).toBeGreaterThan(
        styles.indexOf(".sort-button:focus-visible .sort-chevron"),
      );

      expectAtRule(
        "@media (hover: hover)",
        [],
        [/\.sort-button:focus-visible/],
      );
    },
  verifySortButtonsTintWithAccentSoft =
    function verifySortButtonsTintWithAccentSoft(): void {
      verifySortButtonsTintWithAccentSoftPart1();
      verifySortButtonsTintWithAccentSoftPart2();
    };

describe("table styles 1", () => {
  test("the overlay scrollbar stays inside the rows viewport", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.table-viewport\s*\{[^}]*position:\s*relative/);
  });
});

// The gutter must be one column size shared by the header and body rows:
// A body row without a trailing gutter cell leaves its zebra/selected tint
// Short of the scrollbar. `jsdom` cannot paint this (the vertical scrollbar
// Only appears from measured heights, which `jsdom` reports as zero), so the
// Contract lives in the stylesheet instead of a rendered assertion.
describe("table styles 2", () => {
  test("the scrollbar gutter keeps one cell size for header and body", () => {
    expect.hasAssertions();

    const gutter = requireMatch(
      /\.table-gutter-cell\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(gutter).not.toBeNull();
    expect(gutter[1]).toMatch(/width:\s*14px/);
    expect(gutter[1]).toMatch(/min-width:\s*14px/);
    expect(gutter[1]).toMatch(/max-width:\s*14px/);
    expect(gutter[1]).toMatch(/padding:\s*0/);
  });
});

// The gutter removes the pale strip before the scrollbar, not the scrollbar
// Itself: the track stays opaque behind the thumb.
describe("table styles 3", () => {
  test("the overlay scrollbar keeps an opaque track and thumb", () => {
    expect.hasAssertions();

    const track = requireMatch(/\.table-vtrack\s*\{(?<declarations>[^}]*)\}/),
      thumb = requireMatch(/\.table-vthumb\s*\{(?<declarations>[^}]*)\}/);

    expect(track).not.toBeNull();
    expect(track[1]).toMatch(/background:\s*var\(--scroll-track\)/);
    expect(thumb).not.toBeNull();
    expect(thumb[1]).toMatch(/background:\s*var\(--scroll-thumb\)/);
  });
});

// The footer is a band below the table card, not an overlay and not part of
// The bordered shell: it keeps its own fixed-size slot, wrapping its keys below
// The summary when the two no longer share a line.
describe("table styles 4", () => {
  test("the footer hint sits outside the table shell", () => {
    expect.hasAssertions();

    verifyTheFooterHintSitsOutsideThe();
  });
});

describe("table styles 5", () => {
  test("sort buttons tint with accent-soft on hover", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sort-button:hover\s*\{\s*background:\s*var\(--accent-soft\)/,
    );
    // No orphan hover rule: the media query owns the whole hover state.
    expect(styles).not.toMatch(
      /\.sort-button:hover\s*\{[^}]*color:\s*var\(--text\)/,
    );
  });
});

// Keyboard focus repeats the hover affordance so the header teaches that it
// Sorts before activation, and sits outside the hover guard because a touch
// Screen with a physical keyboard never matches :hover.
describe("table styles 6", () => {
  test("sort buttons tint with accent-soft on keyboard focus", () => {
    expect.hasAssertions();

    verifySortButtonsTintWithAccentSoft();
  });
});

// The prototype's sort control sits on the label, not on the whole column
// Head: it hugs the text and is pulled 6px left so the label still lines up
// With the cell padding.
describe("table styles 7", () => {
  test("sort buttons hug their label instead of filling the cell", () => {
    expect.hasAssertions();

    const button = requireMatch(/\.sort-button\s*\{(?<declarations>[^}]*)\}/);

    expect(button).not.toBeNull();
    expect(button[1]).toMatch(/display:\s*inline-flex/);
    expect(button[1]).not.toMatch(/width:\s*100%/);
    expect(button[1]).toMatch(/margin-left:\s*-6px/);
    expect(styles).not.toMatch(/th:has\(\.sort-button\)/);
  });
});

describe("table styles 8", () => {
  test("sort bubbles leave breathing room around the label", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sort-button\s*\{[^}]*padding:\s*4px 6px[^}]*border-radius:\s*7px/,
    );
  });
});

// The display-order column is compact (4px of padding), so the header's wide
// 12px band must not win, and the sort button's usual 6px pull would push it
// And its 2px ring past the cell's right edge, where the next pinned header
// Paints over the ring.
describe("table styles 9", () => {
  test("the compact order header keeps its sort ring inside the cell", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.table-shell thead th\.table-order-cell\s*\{[^}]*padding-left:\s*4px[^}]*padding-right:\s*4px/,
    );

    const button = requireMatch(
      /\.table-order-cell \.sort-button\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(button).not.toBeNull();
    expect(button[1]).toMatch(/margin-inline:\s*0/);
    expect(button[1]).toMatch(/padding:\s*4px/);
  });
});

describe("table styles 10", () => {
  test("the sorted column stands out in accent-strong", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.sort-button--active\s*\{\s*color:\s*var\(--accent-strong\)/,
    );
  });
});
