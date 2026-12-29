// eslint-disable-next-line import/no-namespace -- The matchers module exports named matchers only.
import * as matchers from "@testing-library/jest-dom/matchers";
import { afterAll, afterEach, expect, vi } from "vitest";
import { cleanup } from "@solidjs/testing-library";
import failOnStderr from "./fail-on-stderr";

expect.extend(matchers);

// Jsdom omits window.scrollTo; memory history schedules it after navigation.
Object.defineProperty(globalThis, "scrollTo", {
  configurable: true,
  // eslint-disable-next-line unicorn/no-useless-undefined -- The stub mirrors the DOM void return.
  value: (): undefined => undefined,
  writable: true,
});

// Jsdom logs "Not implemented" when a canvas asks for a context; the tag
// Planner already falls back to fixed character widths when none exists.
if (typeof HTMLCanvasElement !== "undefined") {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    // eslint-disable-next-line unicorn/no-useless-undefined -- The stub mirrors an unavailable rendering context.
    value: (): undefined => undefined,
    writable: true,
  });
}

// @solidjs/testing-library only auto-registers cleanup when afterEach is a
// Global; this suite imports it, so clean up explicitly.
// eslint-disable-next-line vitest/no-hooks, vitest/require-top-level-describe -- Global setup restores mocks after every test file.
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
