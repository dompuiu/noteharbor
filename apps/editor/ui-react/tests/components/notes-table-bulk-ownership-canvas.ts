import { vi } from "vitest";

const CHAR_WIDTH_PX = 7,
  measureText = function measureText(text: string): {
    readonly width: number;
  } {
    return {
      width: text.length * CHAR_WIDTH_PX,
    };
  },
  isCanvasRenderingContext = function isCanvasRenderingContext(
    value: unknown,
  ): value is CanvasRenderingContext2D {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "measureText" in value
    );
  },
  mockCanvasTextMetrics = function mockCanvasTextMetrics(): void {
    const context = {
      font: "",
      measureText,
    };
    if (!isCanvasRenderingContext(context)) {
      throw new TypeError("Expected a canvas rendering context");
    }
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context,
    );
  },
  canvasMockModule = { mockCanvasTextMetrics };

export default canvasMockModule;
