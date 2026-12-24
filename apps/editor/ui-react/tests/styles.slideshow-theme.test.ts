import { describe, expect, test } from "vitest";
import slideshowThemeHelpers from "./styles-slideshow-theme.helpers";
import stylesSupport from "./styles-support";

const { requireMatch, roomPalette, styles } = stylesSupport,
  {
    verifyTheOverlayChromeUsesTheApp,
    verifyTheOverlayHoverStatesUseThe,
    verifyTheRoomOwnsSelectionCaretAnd,
    verifyTheSlideshowGradeWearsTheTable,
    verifyTheSlideshowPanelKeepsItsDeep,
  } = slideshowThemeHelpers;

// The warm paper world is gone: no glow token, no warm focus exception, and
// No separate plate ring. The overlays use the app's standard red ring.

describe("slideshow overlay styles 1", () => {
  test("the room carries no warm glow or separate focus colour", () => {
    expect.hasAssertions();
    expect(styles).not.toMatch(/--on-dark-glow/);
    expect(styles).not.toMatch(/--on-dark-focus/);
    expect(styles).not.toMatch(/\.slide-images::before/);
    expect(styles).not.toMatch(
      /\.slideshow-screen--overlay \.slide-thumb-btn:focus-visible/,
    );
  });
});

// The room's browser surfaces belong to the app: selection takes the Table's
// Red wash rather than the platform blue, and the caret follows the app's
// Accent. The overlay's scrollbar is inked from the neutral hairline too.
describe("slideshow overlay styles 2", () => {
  test("the room owns selection, caret and scrollbar colour", () => {
    expect.hasAssertions();

    verifyTheRoomOwnsSelectionCaretAnd();
  });
});

// The curated grade keeps the Table's catalogue bands in the room, so a 66
// Reads as uncirculated in both surfaces. The tints are the same semantic
// Pair, not a new room hue.
describe("slideshow overlay styles 3", () => {
  test("the slideshow grade wears the Table's catalogue bands", () => {
    expect.hasAssertions();

    verifyTheSlideshowGradeWearsTheTable();
  });
});

// On paper a tag is just a tag: the slideshow takes the ordinary Ochre
// Family instead of a dark-room wash.
describe("slideshow overlay styles 4", () => {
  test("the slideshow tags wear the ordinary tag family", () => {
    expect.hasAssertions();

    const tag = requireMatch(
      /\.slideshow-screen \.tag\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(tag).not.toBeNull();
    expect(tag[1]).toMatch(/background:\s*var\(--tag-bg\)/);
    expect(tag[1]).toMatch(/border:\s*1px solid var\(--tag-border\)/);
    expect(tag[1]).toMatch(/color:\s*var\(--tag-text\)/);
    expect(tag[1]).not.toMatch(/rgba\(247,\s*185,\s*40/);
  });
});

// The shared chrome uses the app's own control surfaces: white buttons on the
// Grey ground, a white image mat, and neutral washes for empty states.
describe("slideshow overlay styles 5", () => {
  test("the overlay chrome uses the app's control surfaces", () => {
    expect.hasAssertions();

    verifyTheOverlayChromeUsesTheApp();
  });
});

describe("slideshow overlay styles 6", () => {
  test("the overlay hover states use the red action wash", () => {
    expect.hasAssertions();

    verifyTheOverlayHoverStatesUseThe();
  });
});

describe("slideshow overlay styles 7", () => {
  test("no hardcoded neutral white wash remains in the two screens", () => {
    expect.hasAssertions();

    const start = styles.indexOf(".slideshow-screen--overlay {"),
      end = styles.indexOf(".url-field-row {");

    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    expect(styles.slice(start, end)).not.toMatch(/rgba\(\s*255,\s*255,\s*255/);
  });
});

describe("slideshow overlay styles 8", () => {
  test("the slideshow panel keeps its deep floating shadow tokens", () => {
    expect.hasAssertions();

    verifyTheSlideshowPanelKeepsItsDeep();
  });
});

describe("slideshow overlay styles 9", () => {
  test("the room remap stays scoped and leaves the global ink room alone", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/--on-dark-bg:\s*#25282b/);
    expect(styles).toMatch(/--on-dark-text:\s*#ffffff/);

    const palette = roomPalette();

    expect(palette).not.toBeNull();
    // Accent stays the global brand red; the room only remaps roles.
    expect(palette[1]).not.toMatch(/--on-dark-accent/);
  });
});

describe("slideshow overlay styles 10", () => {
  test("focus inside the overlays uses the app's red ring", () => {
    expect.hasAssertions();
    // The overlays no longer carry their own focus colour: the global 2px red
    // Ring applies, so focus reads the same as the table, menus and fields.
    expect(styles).not.toMatch(
      /\.slideshow-screen--overlay :focus-visible,\s*\n\.image-popover-overlay :focus-visible/,
    );

    const global = requireMatch(/:focus-visible\s*\{(?<declarations>[^}]*)\}/);

    expect(global).not.toBeNull();
    expect(global[1]).toMatch(/outline:\s*2px solid var\(--accent\)/);
  });
});
