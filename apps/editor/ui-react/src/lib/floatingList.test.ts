import { afterEach, describe, expect, test } from "vitest";
import { floatingListLayout } from "./floatingList";

const LIST_GAP = 4;
const VIEWPORT_MARGIN = 8;
const MAX_LIST_HEIGHT = 220;
const DEFAULT_VIEWPORT_WIDTH = 1024;
const VIEWPORT_HEIGHT = 800;
const FIELD_TOP = 100;
const FIELD_BOTTOM = 140;
const LOWER_FIELD_TOP = 700;
const LOWER_FIELD_BOTTOM = 740;
const CLAMPED_FIELD_TOP = 520;
const CLAMPED_FIELD_BOTTOM = 560;
const FIELD_LEFT = 20;
const RIGHT_EDGE_FIELD_LEFT = 1000;
const FIELD_WIDTH = 200;
const SHORT_CONTENT_HEIGHT = 100;
const TALL_CONTENT_HEIGHT = 200;

type AnchorBox = Pick<DOMRect, "top" | "bottom" | "left" | "width">;

function anchor(box: AnchorBox): Element {
  return { getBoundingClientRect: () => box } as unknown as Element;
}

const originalHeight = window.innerHeight;
const originalWidth = window.innerWidth;

afterEach(() => {
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: originalHeight,
  });
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: originalWidth,
  });
});

function viewport(height: number, width = DEFAULT_VIEWPORT_WIDTH): void {
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: height,
  });
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
  });
}

describe("floatingListLayout", () => {
  test("opens below the field when the list fits", () => {
    viewport(VIEWPORT_HEIGHT);

    const layout = floatingListLayout(
      anchor({
        top: FIELD_TOP,
        bottom: FIELD_BOTTOM,
        left: FIELD_LEFT,
        width: FIELD_WIDTH,
      }),
      SHORT_CONTENT_HEIGHT,
    );

    expect(layout.top).toBe(FIELD_BOTTOM + LIST_GAP);
    expect(layout.bottom).toBeUndefined();
    expect(layout.left).toBe(FIELD_LEFT);
    expect(layout.width).toBe(FIELD_WIDTH);
  });

  // A field near the bottom flips the list above it instead of letting the
  // viewport crop the menu.
  test("flips above a field near the bottom", () => {
    viewport(VIEWPORT_HEIGHT);

    const layout = floatingListLayout(
      anchor({
        top: LOWER_FIELD_TOP,
        bottom: LOWER_FIELD_BOTTOM,
        left: FIELD_LEFT,
        width: FIELD_WIDTH,
      }),
      TALL_CONTENT_HEIGHT,
    );

    expect(layout.bottom).toBe(VIEWPORT_HEIGHT - LOWER_FIELD_TOP + LIST_GAP);
    expect(layout.top).toBeUndefined();
    expect(layout.maxHeight).toBe(MAX_LIST_HEIGHT);
  });

  test("clamps the height to the space on the chosen side", () => {
    viewport(VIEWPORT_HEIGHT);

    const layout = floatingListLayout(
      anchor({
        top: CLAMPED_FIELD_TOP,
        bottom: CLAMPED_FIELD_BOTTOM,
        left: FIELD_LEFT,
        width: FIELD_WIDTH,
      }),
      TALL_CONTENT_HEIGHT,
    );

    // 800 - 560 - 4 - 8 = 228 below, but the list only wants 200, so it fits.
    expect(layout.top).toBe(CLAMPED_FIELD_BOTTOM + LIST_GAP);
    expect(layout.maxHeight).toBe(MAX_LIST_HEIGHT);
  });

  test("keeps the list inside the right edge", () => {
    viewport(VIEWPORT_HEIGHT, DEFAULT_VIEWPORT_WIDTH);

    const layout = floatingListLayout(
      anchor({
        top: FIELD_TOP,
        bottom: FIELD_BOTTOM,
        left: RIGHT_EDGE_FIELD_LEFT,
        width: FIELD_WIDTH,
      }),
      SHORT_CONTENT_HEIGHT,
    );

    expect(layout.left).toBe(
      DEFAULT_VIEWPORT_WIDTH - FIELD_WIDTH - VIEWPORT_MARGIN,
    );
  });
});
