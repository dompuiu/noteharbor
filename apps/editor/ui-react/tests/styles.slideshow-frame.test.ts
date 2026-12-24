import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectAtRule, expectCssBlock, requireMatch } = stylesSupport,
  verifyTheWideRoomFitsAndThePart1 =
    function verifyTheWideRoomFitsAndThePart1(): void {
      expectCssBlock(
        /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
        [
          {
            group: 1,
            patterns: [
              /height:\s*calc\(100dvh - 32px\)/,
              /display:\s*flex/,
              /overflow:\s*hidden/,
            ],
          },
        ],
      );
    },
  verifyTheWideRoomFitsAndThePart2 =
    function verifyTheWideRoomFitsAndThePart2(): void {
      expectCssBlock(
        /\.slideshow-screen--overlay \.slide-card\s*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/overflow-y:\s*auto/] }],
      );
      expectAtRule("@media (min-width: 1101px)", [
        /\.slideshow-screen--overlay \.slide-card\s*\{[^}]*overflow:\s*hidden/,
        /grid-auto-rows:\s*minmax\(0,\s*1fr\)/,
        /position:\s*absolute/,
        /object-fit:\s*contain/,
      ]);
    },
  verifyTheWideRoomFitsAndThe = function verifyTheWideRoomFitsAndThe(): void {
    verifyTheWideRoomFitsAndThePart1();
    verifyTheWideRoomFitsAndThePart2();
  },
  verifyTheSlideshowTopBarWraps =
    function verifyTheSlideshowTopBarWraps(): void {
      const topbar = requireMatch(
        /\.slideshow-topbar\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(topbar).not.toBeNull();
      expect(topbar[1]).toMatch(/flex-wrap:\s*wrap/);

      {
        const actions = requireMatch(
          /\.slideshow-topbar-actions\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(actions).not.toBeNull();
        expect(actions[1]).toMatch(/flex-wrap:\s*wrap/);
      }
    };

// The slideshow floats over the app like the image preview: a full-viewport
// Scrim with the slideshow panel on top, so the sidebar stays visible and
// Hoverable behind it instead of being covered by an opaque panel.

describe("slideshow overlay styles 1", () => {
  test("scrims the viewport with the image-preview tint", () => {
    expect.hasAssertions();

    const overlay = requireMatch(
      /\.slideshow-screen--overlay\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(overlay).not.toBeNull();
    expect(overlay[1]).toMatch(/position:\s*fixed/);
    expect(overlay[1]).toMatch(/inset:\s*0/);
    expect(overlay[1]).toMatch(/background:\s*rgba\(0,\s*0,\s*0,\s*0\.88\)/);
    // The scrim carries the on-dark text colour so the image preview, which is
    // A sibling of the panel, still inherits readable light text.
    expect(overlay[1]).toMatch(/color:\s*var\(--on-dark-text\)/);
  });
});

// The panel fills the scrim so the slideshow keeps the estate the old
// Near-full-viewport panel had.
describe("slideshow overlay styles 2", () => {
  test("the slideshow panel fills the scrim", () => {
    expect.hasAssertions();

    const panel = requireMatch(
      /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).toMatch(/background:\s*var\(--on-dark-bg\)/);
    expect(panel[1]).toMatch(/height:\s*calc\(100vh - 32px\)/);
  });
});

// The room keeps the scrim's 16px gutter and its own height never scrolls.
// Wide, two-column pages shrink the plates to fit; only the stacked page
// Scrolls, and it scrolls as one card.
describe("slideshow overlay styles 3", () => {
  test("the wide room fits and the stacked page scrolls once", () => {
    expect.hasAssertions();

    verifyTheWideRoomFitsAndThe();
  });
});

// The slideshow is fluid: it has no floor, so a 1024px window keeps the
// Page and both turns reachable instead of scrolling the overlay sideways.
describe("slideshow overlay styles 4", () => {
  test("the slideshow panel is fluid instead of holding a floor", () => {
    expect.hasAssertions();

    const panel = requireMatch(
      /\.slideshow-screen--overlay \.slideshow-panel\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).not.toMatch(/min-width:\s*calc\(1200px - 32px\)/);
    expect(panel[1]).toMatch(/width:\s*100%/);
    expect(panel[1]).toMatch(/max-width:\s*1400px/);
  });
});

// Below the card's two-column width the entry leads and the plates follow,
// So the catalogue values stay readable before the images take the width.
describe("slideshow overlay styles 5", () => {
  test("the slide card stacks the entry above the plates when narrow", () => {
    expect.hasAssertions();

    const narrow = requireMatch(
      /@media \(max-width: 1100px\)\s*\{(?<body>[\s\S]*?)\n\}/,
    );

    expect(narrow).not.toBeNull();
    expect(narrow[1]).toMatch(
      /\.slide-card\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );
    expect(narrow[1]).toMatch(/\.slide-meta\s*\{[^}]*order:\s*-1/);
  });
});

// The top bar gives way instead of widening the room: both its halves wrap.
describe("slideshow overlay styles 6", () => {
  test("the slideshow top bar wraps", () => {
    expect.hasAssertions();

    verifyTheSlideshowTopBarWraps();
  });
});

// Both turns stay reachable at a short window: the foot sticks to the room.
describe("slideshow overlay styles 7", () => {
  test("the neighbour turns stay pinned to the room", () => {
    expect.hasAssertions();

    const foot = requireMatch(/\.slideshow-foot\s*\{(?<declarations>[^}]*)\}/);

    expect(foot).not.toBeNull();
    expect(foot[1]).toMatch(/position:\s*sticky/);
    expect(foot[1]).toMatch(/bottom:\s*0/);
  });
});

// Spacing follows the documented 4px base with 8/12/16/24/32 as the working
// Steps, so the catalogue page's new rules must not introduce their own
// 1/2/5/10/20px rhythm.
describe("slideshow overlay styles 8", () => {
  test("the catalogue page's spacing snaps to the documented steps", () => {
    expect.hasAssertions();

    expectCssBlock(/\.slideshow-progress\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/gap:\s*4px/] },
    ]);
    expectCssBlock(/\.slideshow-turn-text\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/gap:\s*4px/] },
    ]);
    expectCssBlock(/\.slideshow-foot\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/margin-top:\s*24px/] },
    ]);
    expectCssBlock(/\.slideshow-filter-chip\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/padding:\s*4px 12px/] },
    ]);
  });
});

// The turn's direction reads as the presentation room label — 600 weight at
// 0.68rem with 0.12em tracking — instead of an invented third label step.
describe("slideshow overlay styles 9", () => {
  test("the turn direction wears the presentation room label", () => {
    expect.hasAssertions();

    const direction = requireMatch(
      /\.slideshow-turn-direction\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(direction).not.toBeNull();
    expect(direction[1]).toMatch(/font-size:\s*0\.68rem/);
    expect(direction[1]).toMatch(/font-weight:\s*600/);
    expect(direction[1]).toMatch(/letter-spacing:\s*0\.12em/);
  });
});

describe("slideshow overlay styles 10", () => {
  test("the edit-note overlay keeps its own vertical scroll", () => {
    expect.hasAssertions();

    const overlay = requireMatch(
      /\.edit-note-overlay\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(overlay).not.toBeNull();
    expect(overlay[1]).toMatch(/overflow:\s*auto/);
    expect(overlay[1]).not.toMatch(/overflow-y/);
  });
});
