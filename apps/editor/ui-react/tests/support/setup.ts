// eslint-disable-next-line import/no-namespace -- The matchers module exports named matchers only.
import * as matchers from "@testing-library/jest-dom/matchers";
import { afterAll, afterEach, expect, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import failOnStderr from "./fail-on-stderr";

expect.extend(matchers);

// `jsdom` has no canvas. The table measures chip text through a 2D context, so
// Give every test the same deterministic metric instead of letting `jsdom` log a
// "not implemented" line for each measurement. Tests that need different
// Metrics still spy on `getContext` and restore back to this stand-in.
const FALLBACK_CHAR_WIDTH = 8,
  textContext = {
    font: "",
    measureText: (text: string): { readonly width: number } => {
      const returnValue = {
        width: text.length * FALLBACK_CHAR_WIDTH,
      };
      return returnValue;
    },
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
  };

if (isCanvasRenderingContext(textContext)) {
  Reflect.set(
    HTMLCanvasElement.prototype,
    "getContext",
    (): CanvasRenderingContext2D => textContext,
  );
}

// eslint-disable-next-line vitest/no-hooks, vitest/require-top-level-describe -- Global setup cleans up after every test file.
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  failOnStderr.assertNone("during test");
});

// eslint-disable-next-line vitest/no-hooks, vitest/require-top-level-describe -- Global setup checks stderr emitted outside a test.
afterAll(() => {
  failOnStderr.assertNone("after the test file");
});
