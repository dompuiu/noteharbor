import { describe, vi } from "vitest";
import chromeCases from "./notes-table.chrome.cases";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});
vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table chrome", () => {
  chromeCases.registerRootTestsOne();
  chromeCases.registerRootTestsTwo();

  describe("footer summary and blockers", () => {
    chromeCases.registerFooterTestsOne();
    chromeCases.registerFooterTestsTwo();
  });
});
