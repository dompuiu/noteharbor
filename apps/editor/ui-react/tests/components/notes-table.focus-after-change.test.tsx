import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import notesTableFocusSupport from "./notes-table.focus-after-change.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
    chooseRowAction,
    confirmDelete,
    deleteRowAndWaitGone,
    expectFocusedActiveRow,
    expectFocusedRow,
    note,
    notesState,
    openTable,
    renderTable,
    rowFor,
    selectTwoRowsForBulkDelete,
    setupTest,
    waitForTextRemoved,
  } = notesTableFocusSupport,
  runRowDeleteFocusTest =
    async function runRowDeleteFocusTest(): Promise<void> {
      const user = await openTable();

      await deleteRowAndWaitGone(user, "BBBB");
      await expectFocusedActiveRow("CCCC");
    },
  runLastRowDeleteFocusTest =
    async function runLastRowDeleteFocusTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await chooseRowAction(user, "CCCC", "Delete");
      await confirmDelete(user);

      await waitFor(() => {
        expect(screen.queryByText("CCCC")).not.toBeInTheDocument();
      });
      {
        const replacement = await rowFor("BBBB");
        await waitFor(() => {
          expect(replacement).toHaveFocus();
        });
      }
    },
  runBulkDeleteFocusTest =
    async function runBulkDeleteFocusTest(): Promise<void> {
      const user = await openTable();

      await selectTwoRowsForBulkDelete(user);
      await waitForTextRemoved("AAAA");
      await waitForTextRemoved("BBBB");
      await expectFocusedRow("CCCC");
    },
  runOnlyRowDeleteFocusTest =
    async function runOnlyRowDeleteFocusTest(): Promise<void> {
      notesState.database = [note(1, "AAAA")];
      const user = userEvent.setup(),
        { container } = renderTable();
      await screen.findByText("AAAA");

      await chooseRowAction(user, "AAAA", "Delete");
      await confirmDelete(user);

      await waitFor(() => {
        expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
      });
      {
        const anchor = container.querySelector(".table-focus-anchor");
        await waitFor(() => {
          expect(anchor).toHaveFocus();
        });
      }
    },
  registerFocusTestsOne = function registerFocusTestsOne(): void {
    test("deleting a row moves focus to the row that replaces it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRowDeleteFocusTest);
    });

    test("deleting the last row moves focus to the new last row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runLastRowDeleteFocusTest);
    });
  },
  registerFocusTestsTwo = function registerFocusTestsTwo(): void {
    test("bulk delete moves focus to the row in the first deleted slot", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runBulkDeleteFocusTest);
    });

    test("deleting the only row keeps focus on the table anchor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runOnlyRowDeleteFocusTest);
    });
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
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/collections", () => {
  const returnValue = {
    default: {
      useCollections: (): {
        collections: { id: number; is_default: number; name: string }[];
      } => {
        const returnValue = {
          collections: [
            { id: 1, is_default: 1, name: "Test" },
            { id: 2, is_default: 0, name: "Archive" },
          ],
        };
        return returnValue;
      },
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("delete keeps the cursor on the table", () => {
  registerFocusTestsOne();
  registerFocusTestsTwo();
});
