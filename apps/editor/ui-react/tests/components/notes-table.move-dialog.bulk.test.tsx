import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import moveDialogHarness from "./notes-table.move-dialog.harness";
import moveDialogSupport from "./notes-table.move-dialog.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { defaultTableState, moveNotes, renderTable, setupTest } =
    moveDialogHarness,
  {
    THIRD_NOTE_ID,
    currentRoute,
    expectBulkMoveDefaults,
    openBulkMove,
    selectNotesForMove,
    storedState,
  } = moveDialogSupport,
  confirmBulkMove = async function confirmBulkMove(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const dialog = await screen.findByRole("dialog", {
      name: "Move 2 notes",
    });
    expectBulkMoveDefaults(dialog);
    await user.click(within(dialog).getByRole("button", { name: "Move" }));
  },
  expectBulkMoveSent = async function expectBulkMoveSent(): Promise<void> {
    await waitFor(() => {
      expect(moveNotes).toHaveBeenCalledWith({
        ids: [1, THIRD_NOTE_ID],
        position: {
          mode: "end",
          referenceId: undefined,
        },
        sourceCollectionId: 1,
        targetCollectionId: 2,
      });
      expect(currentRoute()).toBe("/catalog/collections/2/view");
    });
  },
  bulkMoveTableS = async function bulkMoveTableS(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    // Tick the later row first: the dialog must follow the table, not the
    // Order the checkboxes were clicked.
    await selectNotesForMove(user, ["CCCC", "AAAA"]);
    await confirmBulkMove(user);
    await expectBulkMoveSent();

    await expect(screen.findByRole("status")).resolves.toHaveTextContent(
      "Moved 2 notes to Other.",
    );
  },
  storeNonDefaultTableState = function storeNonDefaultTableState(): void {
    // This harness keeps the same NotesTable props across the redirect, so the
    // Reset lands on the collection it is showing.
    localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({
        sortDirection: "desc",
        sortKey: "denomination",
        visibleColumnKeys: [],
      }),
    );
  },
  openBulkMoveAndConfirm = async function openBulkMoveAndConfirm(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const dialog = await openBulkMove(user);
    await user.click(within(dialog).getByRole("button", { name: "Move" }));
  },
  expectDefaultTableSort =
    async function expectDefaultTableSort(): Promise<void> {
      await waitFor(() => {
        expect(
          JSON.parse(storedState("noteharbor.notesTableState.1")),
        ).toMatchObject({
          sortDirection: defaultTableState().sortDirection,
          sortKey: defaultTableState().sortKey,
        });
      });
    },
  redirectReopensTableDefault =
    async function redirectReopensTableDefault(): Promise<void> {
      const user = userEvent.setup();
      storeNonDefaultTableState();
      renderTable();
      await openBulkMoveAndConfirm(user);
      await expectDefaultTableSort();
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
  test("a bulk move keeps the table's order and redirects by default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, bulkMoveTableS);
  });

  test("a redirect reopens the table with the default sort", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, redirectReopensTableDefault);
  });
});
