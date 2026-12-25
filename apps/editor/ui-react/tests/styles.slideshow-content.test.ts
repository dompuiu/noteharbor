import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const {
    atRule,
    expectCssBlock,
    requireMatch,
    roomPalette,
    styles,
    verifyMatch,
  } = stylesSupport,
  verifyTheImagePopoverKeepsOneRoomPart1 =
    function verifyTheImagePopoverKeepsOneRoomPart1(): void {
      // The panel's height follows the plate. A viewport-tall room for the zoom
      // View grew the panel on 1:1, and the fast wheel back to Fit could leave
      // The well collapsed around a crop of the lifted plate.
      expect(styles).not.toMatch(/\.image-popover-content--zoomed\s*\{/);

      expect(styles).not.toMatch(/\.image-popover-image-wrap--zoomed\s*\{/);

      const well = requireMatch(
        /\.image-popover-image-wrap--zoomed \.image-popover-image-clip\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(well).not.toBeNull();
      expect(well[1]).toMatch(/overflow:\s*hidden/);
      // The well takes its height from the component's fit measurement, so no
      // Rule may size it and collapse the row to the arrows.
      expect(well[1]).not.toMatch(/height:/);
    },
  verifyTheImagePopoverKeepsOneRoomPart2 =
    function verifyTheImagePopoverKeepsOneRoomPart2(): void {
      // The lifted plate is placed and sized from state, so no rule can re-lift
      // It after React has returned to Fit.
      expect(styles).not.toMatch(/\.image-popover-image-wrap--zoomed img\s*\{/);
    },
  verifyTheImagePopoverKeepsOneRoom =
    function verifyTheImagePopoverKeepsOneRoom(): void {
      verifyTheImagePopoverKeepsOneRoomPart1();
      verifyTheImagePopoverKeepsOneRoomPart2();
    },
  verifyTheImagePopoverSideToggleHoldsPart1 =
    function verifyTheImagePopoverSideToggleHoldsPart1(): void {
      expectCssBlock(/\.image-popover-sides,[^{]*\{(?<declarations>[^}]*)\}/, [
        {
          group: 1,
          patterns: [/border-radius:\s*var\(--radius-control\)/],
        },
      ]);
    },
  verifyTheImagePopoverSideToggleHoldsPart2 =
    function verifyTheImagePopoverSideToggleHoldsPart2(): void {
      expectCssBlock(
        /\.image-popover-side-button\[aria-pressed="true"\][^{]*\{(?<declarations>[^}]*)\}/,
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
      expectCssBlock(
        /\.image-popover-side-button\[aria-disabled="true"\][^{]*\{(?<declarations>[^}]*)\}/,
        [{ group: 1, patterns: [/opacity:\s*0\.45/] }],
      );
    },
  verifyTheImagePopoverSideToggleHolds =
    function verifyTheImagePopoverSideToggleHolds(): void {
      verifyTheImagePopoverSideToggleHoldsPart1();
      verifyTheImagePopoverSideToggleHoldsPart2();
    },
  verifyTheImagePopoverEmptyStateIs =
    function verifyTheImagePopoverEmptyStateIs(): void {
      const empty = requireMatch(
        /\.image-popover-empty-state\s*\{(?<declarations>[^}]*)\}/,
      );

      expect(empty).not.toBeNull();
      expect(empty[1]).toMatch(/width:\s*min\(420px,\s*100%\)/);
      expect(empty[1]).toMatch(/min-height:\s*min\(30vh,\s*280px\)/);

      {
        const file = requireMatch(
          /\.image-popover-empty-file\s*\{(?<declarations>[^}]*)\}/,
        );

        expect(file).not.toBeNull();
        expect(file[1]).toMatch(/color:\s*var\(--on-dark-muted\)/);
      }
    },
  verifyBothOverlayRootsMapTheRoom =
    function verifyBothOverlayRootsMapTheRoom(): void {
      const palette = roomPalette();
      verifyMatch(palette, [
        {
          group: 1,
          patterns: [
            /--on-dark-bg:\s*var\(--surface-3\)/,
            /--on-dark-bg-translucent:\s*var\(--surface-3\)/,
            /--on-dark-surface:\s*var\(--surface\)/,
            /--on-dark-text:\s*var\(--text\)/,
            /--on-dark-muted:\s*var\(--text-muted\)/,
            /--on-dark-label:\s*var\(--text-muted\)/,
            /--on-dark-border:\s*var\(--border\)/,
            /--on-dark-border-strong:\s*var\(--border-control\)/,
            /--on-dark-link:\s*var\(--accent-strong\)/,
          ],
        },
      ]);
    };

describe("slideshow overlay styles 1", () => {
  test("a narrow window stacks the note editor's grids and actions", () => {
    expect.hasAssertions();

    const narrow = atRule(styles, "@media (max-width: 900px)");

    expect(narrow).not.toBeNull();
    expect(narrow).toContain("#edit-note-form");
    expect(narrow).toContain(".image-slot-grid");
    expect(narrow).toContain(".scrape-conflict-values");
  });
});

describe("slideshow overlay styles 2", () => {
  test("a narrow window relaxes the conflict panel's grid and actions", () => {
    expect.hasAssertions();

    const narrow = atRule(styles, "@media (max-width: 900px)");

    expect(narrow).not.toBeNull();
    expect(narrow).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    expect(narrow).toMatch(
      /\.scrape-conflict-panel \.inline-actions\s*\{[^}]*flex-wrap:\s*wrap/,
    );
  });
});

describe("slideshow overlay styles 3", () => {
  test("the image popover scrolls instead of squeezing", () => {
    expect.hasAssertions();

    const overlay = requireMatch(
      /\.image-popover-overlay\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(overlay).not.toBeNull();
    expect(overlay[1]).toMatch(/overflow:\s*auto/);
  });
});

describe("slideshow overlay styles 4", () => {
  test("the image popover keeps one room size across Fit and zoom", () => {
    expect.hasAssertions();

    verifyTheImagePopoverKeepsOneRoom();
  });
});

describe("slideshow overlay styles 5", () => {
  test("the image popover content fits a narrow window", () => {
    expect.hasAssertions();

    expectCssBlock(/\.image-popover-content\s*\{(?<declarations>[^}]*)\}/, [
      {
        absent: [/min-width:/],
        group: 1,
        patterns: [
          /width:\s*min\(1400px,\s*96vw\)/,
          /max-width:\s*100%/,
          /margin:\s*auto/,
        ],
      },
    ]);
    expectCssBlock(/\.image-popover-topbar\s*\{(?<declarations>[^}]*)\}/, [
      { group: 1, patterns: [/flex-wrap:\s*wrap/] },
    ]);
  });
});

describe("slideshow overlay styles 6", () => {
  test("the image popover zoom is one 36px scale instrument", () => {
    expect.hasAssertions();
    expect(styles).toMatch(/\.image-popover-zoom\s*\{[^}]*height:\s*36px/);

    // The known scales are one segmented block, split by a hairline, and the
    // Ladder stepper sits beside it. The split is an internal divider, so it
    // Takes the 0.1-alpha token rather than the 0.18 structural border.
    const segments = requireMatch(
      /\.image-popover-zoom-segments\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(segments).not.toBeNull();
    expect(segments[1]).toMatch(
      /border-right:\s*1px solid var\(--border-soft\)/,
    );
  });
});

describe("slideshow overlay styles 7", () => {
  test("the image popover side toggle holds its pressed state", () => {
    expect.hasAssertions();

    verifyTheImagePopoverSideToggleHolds();
  });
});

describe("slideshow overlay styles 8", () => {
  test("the image popover empty state is a smaller frame", () => {
    expect.hasAssertions();

    verifyTheImagePopoverEmptyStateIs();
  });
});

describe("slideshow overlay styles 9", () => {
  test("the image popover content owns the on-dark text colour", () => {
    expect.hasAssertions();

    // The popover mounts standalone in the showcase, outside the slideshow
    // Scrim that used to supply the text colour: without its own colour the
    // Arrows, counter, and note label inherit the host's dark text and fade
    // Into the dark background.
    const content = requireMatch(
      /\.image-popover-content\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(content).not.toBeNull();
    expect(content[1]).toMatch(/color:\s*var\(--on-dark-text\)/);
  });
});

// One room: both overlay roots map their on-dark roles onto the Editor's own
// Neutral ladder and deep-red action ramp, so the two presentation screens
// Read as the same app as the Table and the rest of the Editor is untouched.
describe("slideshow overlay styles 10", () => {
  test("both overlay roots map the room to the app's neutral ladder", () => {
    expect.hasAssertions();

    verifyBothOverlayRootsMapTheRoom();
  });
});

// The room tokens are new names shared by both directions, so the seam is
// The same whichever palette wins.
describe("slideshow overlay styles 11", () => {
  test("the room defines its wash, plate and inset tokens", () => {
    expect.hasAssertions();

    const palette = roomPalette();

    expect(palette).not.toBeNull();
    expect(palette[1]).toMatch(
      /--on-dark-wash:\s*rgba\(37,\s*40,\s*43,\s*0\.04\)/,
    );
    expect(palette[1]).toMatch(
      /--on-dark-wash-strong:\s*rgba\(37,\s*40,\s*43,\s*0\.08\)/,
    );
    expect(palette[1]).toMatch(/--on-dark-plate:\s*var\(--surface\)/);
    expect(palette[1]).toMatch(/--on-dark-inset:\s*var\(--surface-2\)/);
  });
});
