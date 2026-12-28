// eslint-disable-next-line import/no-namespace -- The matchers module exports named matchers only.
import * as matchers from "@testing-library/jest-dom/matchers";
import { afterEach, expect, vi } from "vitest";

expect.extend(matchers);

// @solidjs/testing-library registers its own afterEach cleanup when imported.
// eslint-disable-next-line vitest/no-hooks, vitest/require-top-level-describe -- Global setup restores mocks after every test file.
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
