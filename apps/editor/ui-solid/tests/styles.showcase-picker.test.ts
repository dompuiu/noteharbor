import { describe, expect, test } from "vitest";
import stylesSupport from "./styles-support";

const { expectCssBlock, expectScrollingBodyReservesRing, zIndex } =
  stylesSupport;

// The Add dialog's Notes tab and the standalone finder both sit in a
// .showcase-manager-backdrop scrim. The filter bar portals its field menu and
// Tag suggestions to <body>, so those surfaces must clear that scrim: painted
// Underneath it, they read as "the menu never opened" and a click on one
// Dismisses the dialog instead.
describe("showcase picker filter popovers", () => {
  test("the field menu, tag list and more-filters menu clear the scrim", () => {
    expect.hasAssertions();

    const scrim = zIndex(".showcase-manager-backdrop");

    for (const selector of [
      ".table-filter-menu.showcase-picker-popover",
      ".tags-filter-dropdown.showcase-picker-popover",
      ".table-filter-chips--popover.showcase-picker-popover",
    ]) {
      expect(zIndex(selector), selector).toBeGreaterThan(scrim);
    }
  });
});

// The Add dialog's Notes tab and the standalone finder both scroll their
// Picker body. The filter field's ring is painted outside its box, so the
// Scrollport's padding edge has to sit at least its reach (outline plus
// Offset) beyond the toolbar; a padding-only fix would shift the content.
describe("showcase picker scroll bodies", () => {
  test("both scrolling bodies reserve the filter field's ring reach", () => {
    expect.hasAssertions();

    const ring = expectCssBlock(
        /^\.table-search--scoped:has\(\.table-search-input:focus-visible\)\s*\{(?<declarations>[^}]*)\}/m,
      ),
      outline = Number(/outline:\s*(?<width>\d+)px/.exec(ring[1])?.[1]),
      offset = Number(/outline-offset:\s*(?<offset>\d+)px/.exec(ring[1])?.[1]);
    expectScrollingBodyReservesRing(".showcase-picker-body", outline, offset);
    expectScrollingBodyReservesRing(".showcase-add-body", outline, offset);
  });
});
