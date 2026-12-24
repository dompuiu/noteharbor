import { describe, expect, test, vi } from "vitest";
import moveDialogHarness from "./notes-table.move-dialog.harness";
import moveDialogSupport from "./notes-table.move-dialog.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    collections,
    expectBulkBarWithMoveAction,
    expectRowMenuMovePlacement,
    expectSingleRowMenuNoMove,
    renderTable,
    setupTest,
  } = moveDialogHarness,
  { expectSingleCollectionBulkBar, openRowMenu, selectNote } =
    moveDialogSupport,
  bulkBarPutsMove = async function bulkBarPutsMove(): Promise<void> {
    const user = userEvent.setup();

    await expectBulkBarWithMoveAction(user);
    renderTable({ collectionList: [collections[0]] });
    await selectNote(user);
    expectSingleCollectionBulkBar();
  },
  rowMenuMoveAbove = async function rowMenuMoveAbove(): Promise<void> {
    const user = userEvent.setup();
    {
      const { unmount } = renderTable();

      {
        const menu = await openRowMenu(user, "AAAA");
        expectRowMenuMovePlacement(menu);
      }
      unmount();
    }

    renderTable({ collectionList: [collections[0]] });
    await expectSingleRowMenuNoMove(user);
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      moveNotes: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("moving notes from the table", () => {
  test("the bulk bar puts Move to… before Delete, and hides it with one collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, bulkBarPutsMove);
  });

  test("the row menu keeps Move to… above the rule that sets Delete apart", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, rowMenuMoveAbove);
  });
});
