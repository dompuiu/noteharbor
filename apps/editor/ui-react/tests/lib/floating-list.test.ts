import { describe, expect, test, vi } from "vitest";
import floatingListModule from "../../src/lib/floating-list";
import runWithSetupModule from "../support/run-with-setup";

const { floatingListLayout } = floatingListModule,
  originalHeight = window.innerHeight,
  originalWidth = window.innerWidth,
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      Object.defineProperties(globalThis, {
        innerHeight: {
          configurable: true,
          value: originalHeight,
        },
        innerWidth: {
          configurable: true,
          value: originalWidth,
        },
      });
    });
  },
  LIST_GAP = 4,
  VIEWPORT_MARGIN = 8,
  MAX_LIST_HEIGHT = 220,
  DEFAULT_VIEWPORT_WIDTH = 1024,
  VIEWPORT_HEIGHT = 800,
  FIELD_TOP = 100,
  FIELD_BOTTOM = 140,
  LOWER_FIELD_TOP = 700,
  LOWER_FIELD_BOTTOM = 740,
  CLAMPED_FIELD_TOP = 520,
  CLAMPED_FIELD_BOTTOM = 560,
  FIELD_LEFT = 20,
  RIGHT_EDGE_FIELD_LEFT = 1000,
  FIELD_WIDTH = 200,
  SHORT_CONTENT_HEIGHT = 100,
  TALL_CONTENT_HEIGHT = 200,
  anchor = function anchor(box: AnchorBox): Element {
    const element = document.createElement("div");
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      bottom: box.bottom,
      height: box.bottom - box.top,
      left: box.left,
      right: box.left + box.width,
      toJSON: () => ({}),
      top: box.top,
      width: box.width,
      x: box.left,
      y: box.top,
    });
    return element;
  },
  viewport = function viewport(): void {
    Object.defineProperties(globalThis, {
      innerHeight: {
        configurable: true,
        value: VIEWPORT_HEIGHT,
      },
      innerWidth: {
        configurable: true,
        value: DEFAULT_VIEWPORT_WIDTH,
      },
    });
  },
  runOpensBelow = function runOpensBelow(): void {
    viewport();

    const layout = floatingListLayout(
      anchor({
        bottom: FIELD_BOTTOM,
        left: FIELD_LEFT,
        top: FIELD_TOP,
        width: FIELD_WIDTH,
      }),
      SHORT_CONTENT_HEIGHT,
    );

    expect(layout.top).toBe(FIELD_BOTTOM + LIST_GAP);
    expect(layout.bottom).toBeUndefined();
    expect(layout.left).toBe(FIELD_LEFT);
    expect(layout.width).toBe(FIELD_WIDTH);
  },
  runFlipsAbove = function runFlipsAbove(): void {
    viewport();

    const layout = floatingListLayout(
      anchor({
        bottom: LOWER_FIELD_BOTTOM,
        left: FIELD_LEFT,
        top: LOWER_FIELD_TOP,
        width: FIELD_WIDTH,
      }),
      TALL_CONTENT_HEIGHT,
    );

    expect(layout.bottom).toBe(VIEWPORT_HEIGHT - LOWER_FIELD_TOP + LIST_GAP);
    expect(layout.top).toBeUndefined();
    expect(layout.maxHeight).toBe(MAX_LIST_HEIGHT);
  },
  runClampsHeight = function runClampsHeight(): void {
    viewport();

    const layout = floatingListLayout(
      anchor({
        bottom: CLAMPED_FIELD_BOTTOM,
        left: FIELD_LEFT,
        top: CLAMPED_FIELD_TOP,
        width: FIELD_WIDTH,
      }),
      TALL_CONTENT_HEIGHT,
    );

    // 800 - 560 - 4 - 8 = 228 below, but the list only wants 200, so it fits.
    expect(layout.top).toBe(CLAMPED_FIELD_BOTTOM + LIST_GAP);
    expect(layout.maxHeight).toBe(MAX_LIST_HEIGHT);
  },
  runKeepsRightEdge = function runKeepsRightEdge(): void {
    viewport();

    const layout = floatingListLayout(
      anchor({
        bottom: FIELD_BOTTOM,
        left: RIGHT_EDGE_FIELD_LEFT,
        top: FIELD_TOP,
        width: FIELD_WIDTH,
      }),
      SHORT_CONTENT_HEIGHT,
    );

    expect(layout.left).toBe(
      DEFAULT_VIEWPORT_WIDTH - FIELD_WIDTH - VIEWPORT_MARGIN,
    );
  };

type AnchorBox = Readonly<
  Pick<LockedDOMRect, "top" | "bottom" | "left" | "width">
>;

describe("floatingListLayout", () => {
  test("opens below the field when the list fits", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOpensBelow);
  });
});

describe("floatingListLayout part 2", () => {
  // A field near the bottom flips the list above it instead of letting the
  // Viewport crop the menu.
  test("flips above a field near the bottom", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFlipsAbove);
  });
});

describe("floatingListLayout part 3", () => {
  test("clamps the height to the space on the chosen side", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runClampsHeight);
  });
});

describe("floatingListLayout part 4", () => {
  test("keeps the list inside the right edge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runKeepsRightEdge);
  });
});
