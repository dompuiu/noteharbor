import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import sidebarSelectionSupport from "./sidebar.selection.support";

const {
  closeRailWithEscape,
  expectCursorPaintCleared,
  expectRailOpenWithSelection,
  renderAndOpenNoteRowRail,
  setupTest,
} = sidebarSelectionSupport;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      deleteNote: vi.fn(),
      deleteShowcase: vi.fn(),
      getCollections: vi.fn(),
      getNotes: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNotes: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.virtualizer");
  return virtualizerModule;
});

describe("sidebar selection", () => {
  test("b opens the rail without dropping the selection or the row focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { checkbox, row, user } = await renderAndOpenNoteRowRail();
      expectRailOpenWithSelection(row, checkbox);
      await closeRailWithEscape(user, row, checkbox);
      await expectCursorPaintCleared(row);
    });
  });
});
