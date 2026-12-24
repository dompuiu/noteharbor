import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, expectValueMatches, popoverWidthRule, requireMatch } =
    stylesSupport,
  popoverWidthRuleForNarrow = popoverWidthRule,
  requireNarrowPopoverRule = function requireNarrowPopoverRule(
    header: string,
  ): string {
    const narrow = popoverWidthRuleForNarrow(header);

    if (narrow === undefined) {
      throw new Error(`Expected a popover width rule for ${header}`);
    }

    // The zoomed room keeps its own height rule: the width query must not
    // Reach in and reshape the stage rows.
    expect(narrow).not.toMatch(
      /image-popover-(?<part>content|image-wrap)--zoomed/,
    );

    return narrow;
  },
  narrowPopoverArrow = function narrowPopoverArrow(narrow: string): string {
    const arrow = /\.image-popover-arrow\s*\{(?<declarations>[^}]*)\}/.exec(
      narrow,
    );

    if (!arrow) {
      throw new Error("Expected an image-popover-arrow rule");
    }

    return arrow[1];
  },
  narrowPopoverRules = function narrowPopoverRules(header: string): {
    arrow: string;
    narrow: string;
  } {
    const narrow = requireNarrowPopoverRule(header),
      arrow = narrowPopoverArrow(narrow);
    return { arrow, narrow };
  },
  verifyTheArrowsGiveWayBelow900px =
    function verifyTheArrowsGiveWayBelow900px(): void {
      expectCssBlock(/^\.image-popover-stage\s*\{(?<declarations>[^}]*)\}/m, [
        { group: 1, patterns: [/gap:\s*20px/] },
      ]);
      expectCssBlock(/^\.image-popover-arrow\s*\{(?<declarations>[^}]*)\}/m, [
        {
          absent: [/width:|height:/],
          group: 1,
          patterns: [/position:\s*static/],
        },
      ]);
      const { arrow, narrow } = narrowPopoverRules("@media (max-width: 900px)");
      expectValueMatches(narrow, [
        /\.image-popover-stage\s*\{[^}]*gap:\s*12px/,
        /\.image-popover-overlay\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
      ]);
      expectValueMatches(arrow, [/width:\s*40px/, /height:\s*40px/]);
    };

// The thumbnail's own letterbox is transparent, so a veil over the held
// Plate paints the well in the panel colour instead of showing the previous
// Note around the incoming image.
describe("image popover veil", () => {
  test("the thumbnail's veil matches the popover panel", () => {
    expect.hasAssertions();

    const veil = requireMatch(
      /\.image-popover-image-wrap--warming::after\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(veil).not.toBeNull();
    expect(veil[1]).toMatch(/background:\s*var\(--on-dark-bg-translucent\)/);
  });
});

// The thumbnail fills the well's width and can be letterboxed by the height
// Cap, so its element box is wider than the bitmap. A box shadow drew a grey
// Card around the image; the drop shadow follows the drawn pixels instead, so
// The thumbnail and the settled plate wear the same shadow and it does not
// Blink on every switch.
describe("image popover shadow", () => {
  test("the plate shadow follows the drawn image, not the element box", () => {
    expect.hasAssertions();

    const rule = requireMatch(
      /\.image-popover-image-wrap img\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/filter:\s*drop-shadow\(/);
    expect(rule[1]).not.toMatch(/box-shadow:/);
  });
});

// The popover's width queries share their breakpoints with earlier blocks,
// So take the block that names the popover's stage rather than the first
// (or last) block with that header.
// A narrow window should not keep paying 56px per arrow: below 900px the
// Targets step down to 40px and the stage's gutter tightens, while the
// Layout at 900px and above keeps the roomy targets where space allows.
describe("image popover wide width", () => {
  test("the arrows give way below 900px", () => {
    expect.hasAssertions();

    verifyTheArrowsGiveWayBelow900px();
  });
});

// Both narrow queries carry a `.image-popover-arrow` block of their own and
// Both must leave the zoomed room's height rules alone. Read them together so
// The two width tests do not restate the same extraction and guard.
// At the narrow end the arrows overlay the plate so the scan keeps the
// Panel's full width; the stage collapses to one column and nothing
// Re-clips the plate.
describe("image popover narrow overlay", () => {
  test("below 700px the arrows overlay the plate", () => {
    expect.hasAssertions();

    const { arrow, narrow } = narrowPopoverRules("@media (max-width: 700px)");

    expect(narrow).toMatch(
      /\.image-popover-stage\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );

    expect(arrow).toMatch(/position:\s*absolute/);
    expect(arrow).toMatch(/top:\s*50%/);
    expect(arrow).toMatch(/transform:\s*translateY\(-50%\)/);
    // The arrows ride above the image, its thumbnail and the warming veil.
    expect(arrow).toMatch(/z-index:\s*3/);
  });
});

describe("image popover narrow corners", () => {
  test("below 700px the arrows sit in the stage's corners", () => {
    expect.hasAssertions();

    const { narrow } = narrowPopoverRules("@media (max-width: 700px)");

    expect(narrow).toMatch(
      /\.image-popover-arrow:first-of-type\s*\{[^}]*left:\s*8px/,
    );
    expect(narrow).toMatch(
      /\.image-popover-arrow:last-of-type\s*\{[^}]*right:\s*8px/,
    );
    expect(narrow).not.toMatch(
      /\.image-popover-image-wrap[^{]*\{[^}]*(?<property>width|max-width|padding|overflow):/,
    );
  });
});

// The toggle's checkbox sits inside a `.field-block`, whose text-field chrome
// (a 34px floor and field padding) would otherwise stretch it until the focus
// Ring towered over a 14px box.
describe("note editor image slot styles", () => {
  test("the Generate thumbnail checkbox keeps the field's floor and padding off", () => {
    expect.hasAssertions();

    const checkbox = requireMatch(
      /\.image-generate-toggle input\[type="checkbox"\]\s*\{(?<declarations>[^}]*)\}/,
    );

    expect(checkbox).not.toBeNull();
    expect(checkbox[1]).toMatch(/min-height:\s*0/);
    expect(checkbox[1]).toMatch(/padding:\s*0/);
  });
});
