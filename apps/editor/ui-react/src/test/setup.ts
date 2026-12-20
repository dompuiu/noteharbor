import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// `jsdom` has no canvas. The table measures chip text through a 2D context, so
// Give every test the same deterministic metric instead of letting `jsdom` log a
// "not implemented" line for each measurement. Tests that need different
// Metrics still spy on `getContext` and restore back to this stand-in.
const FALLBACK_CHAR_WIDTH = 8,
  textContext = {
    font: "",
    measureText: (text: string) => ({
      width: String(text).length * FALLBACK_CHAR_WIDTH,
    }),
  } as unknown as CanvasRenderingContext2D;

HTMLCanvasElement.prototype.getContext = (() =>
  textContext) as unknown as typeof HTMLCanvasElement.prototype.getContext;

afterEach(() => {
  cleanup();
});
