import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { requireMatch, styles } = stylesSupport,
  verifySharedArrowIsSticky = function verifySharedArrowIsSticky(): void {
    const shared = requireMatch(/\.arrow-button\s*\{(?<declarations>[^}]*)\}/);

    expect(shared).not.toBeNull();
    expect(shared[1]).toMatch(/position:\s*sticky/);
  },
  verifyThePopoverArrowsAreNotSticky =
    function verifyThePopoverArrowsAreNotSticky(): void {
      const arrow = requireMatch(
        /\.image-popover-arrow\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(arrow).not.toBeNull();
      expect(arrow[1]).toMatch(/position:\s*static/);

      verifySharedArrowIsSticky();

      // Equal specificity, so source order is what lets the popover override it.
      expect(styles.indexOf(".image-popover-arrow {")).toBeGreaterThan(
        styles.indexOf(".arrow-button {"),
      );
    };

// The topbar is the identity, not chrome: the popover's arrows must sit in
// The stage's own centring instead of the note page's sticky offset. The
// Shared arrow stays sticky, so only the popover is released.

describe("slideshow overlay styles 1", () => {
  test("the popover arrows are not sticky, and the shared arrow still is", () => {
    expect.hasAssertions();

    verifyThePopoverArrowsAreNotSticky();
  });
});

// Close keeps its quiet exit in both overlays: the shared 36px box stays and
// The pill's ground and edge go, so the popover close reads exactly like the
// Slideshow's, hover included.
describe("slideshow overlay styles 2", () => {
  test("the popover close matches the slideshow close", () => {
    expect.hasAssertions();

    const close = requireMatch(
      /\.slideshow-close,\n\.image-popover-close\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(close).not.toBeNull();
    expect(close[1]).toMatch(/background:\s*transparent/);
    expect(close[1]).toMatch(/border-color:\s*transparent/);
    expect(close[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
  });
});

describe("slideshow overlay styles 3", () => {
  test("both overlay closes inherit their shared hover pill", () => {
    expect.hasAssertions();
    // The hover is the shared pill, inherited rather than restated, so the two
    // Closes cannot drift apart.
    expect(styles).not.toMatch(/\.image-popover-close:hover/);
    expect(styles).not.toMatch(/\.slideshow-close:hover/);
  });
});

// The plate hover is the app's red interaction edge, the same wash and
// Hairline a table row or an outline pill takes.
describe("slideshow overlay styles 4", () => {
  test("the thumbnail hover edge follows the app's red action colour", () => {
    expect.hasAssertions();

    const hover = requireMatch(
      /\.slide-thumb-btn:hover\s*\{(?<declarations>[^}]*border-color:[^}]*)\}/,
    );

    expect(hover).not.toBeNull();
    expect(hover[1]).toMatch(/border-color:\s*var\(--accent\)/);
    expect(hover[1]).toMatch(/background:\s*var\(--accent-soft\)/);
  });
});

describe("slideshow overlay styles 5", () => {
  test("the showcase panel scrolls vertically instead of cropping", () => {
    expect.hasAssertions();

    const panel = requireMatch(
      /\.screen-stack\.showcase-screen > \.screen-body\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(panel).not.toBeNull();
    expect(panel[1]).toMatch(/overflow-y:\s*auto/);
  });
});

// The always-editable canvas marks focus on the card body: the card inside
// Is neutralised so it cannot stack a second ring or wash, and the cell cue
// Is the proof frame's top and bottom rules. Moving to the menu or the
// Ownership footer clears them there, so only one focus plane shows.
describe("slideshow overlay styles 6", () => {
  test("the showcase cell owns the only focus cue", () => {
    expect.hasAssertions();
    expect(styles).toMatch(
      /\.showcase-reorder-cell:has\(\.showcase-card:focus-visible\)::after\s*\{[^}]*clip-path:\s*inset\(0 0 0 0\)/,
    );
    expect(styles).not.toMatch(
      /\.showcase-reorder-cell:has\(:focus-visible\)\s*\{[^}]*box-shadow:\s*inset 0 0 0 2px var\(--accent\)/,
    );
    expect(styles).not.toMatch(/\.showcase-screen--edit \.showcase-card/);
  });
});

// A full-screen overlay owns scrolling while open: the body's bar would
// Only scroll the dimmed app behind it, stacking a second horizontal bar
// Under the overlay's own. The body lock leaves the overlay's bar as the
// Single one. `:has()` needs no ref-counting, so stacked overlays stay
// Locked until the last one closes.
describe("slideshow overlay styles 7", () => {
  test("the body locks horizontal scrolling while an overlay is open", () => {
    expect.hasAssertions();

    const lock = requireMatch(
      /body:has\((?<overlays>[^)]*)\)\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(lock).not.toBeNull();
    expect(lock[1]).toMatch(/\.edit-note-overlay/);
    expect(lock[1]).toMatch(/\.slideshow-screen--overlay/);
    expect(lock[1]).toMatch(/\.image-popover-overlay/);
    expect(lock[2]).toMatch(/overflow-x:\s*clip/);
  });
});
