import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import sidebarSelectionSupport from "./sidebar.selection.support";

const {
  closeRailToCheckbox,
  openRailWithB,
  renderAndSelectCheckbox,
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
  test("mouse selection survives b and Escape returns to its checkbox", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { checkbox, user } = await renderAndSelectCheckbox();
      await openRailWithB(user, checkbox);
      await closeRailToCheckbox(user, checkbox);
    });
  });
});
