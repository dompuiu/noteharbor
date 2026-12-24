import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import notesTableFocusSupport from "./notes-table.focus-after-change.support";
import runWithSetupModule from "../support/run-with-setup";
import selectFieldModule from "../support/select-field";

var {
    chooseRowAction,
    expectFocusedRow,
    focusTableRow,
    note,
    notesState,
    openTable,
    openTableWithContainer,
    rowFor,
    setupTest,
    waitForTextRemoved,
  } = notesTableFocusSupport,
  { chooseSelectOption } = selectFieldModule,
  moveNoteToArchiveAndSave = async function moveNoteToArchiveAndSave(
    user: UserEvent,
  ): Promise<void> {
    // Move the edited note away while other rows remain: the target is gone
    // But the view is not empty, so the cursor must not jump to another row.
    await chooseSelectOption(user, "Collection", "Archive");
    // Redirecting to the destination is the default now; staying is the
    // Deliberate opt-out these tests are about.
    await user.click(
      screen.getByRole("checkbox", { name: "Show Archive after saving" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Save & close" }),
    );
  },
  runSaveLeavesNoteTest =
    async function runSaveLeavesNoteTest(): Promise<void> {
      notesState.database = [note(1, "AAAA"), note(2, "BBBB")];
      const user = await openTable();

      await chooseRowAction(user, "AAAA", "Edit");
      await moveNoteToArchiveAndSave(user);
      await waitForTextRemoved("AAAA");

      {
        const remaining = await rowFor("BBBB");

        expect(remaining).not.toHaveFocus();
        expect(remaining).not.toHaveClass("table-row-link--active");
      }
    },
  runSaveEmptiesViewTest =
    async function runSaveEmptiesViewTest(): Promise<void> {
      notesState.database = [note(1, "AAAA")];
      const { container, user } = await openTableWithContainer();

      await chooseRowAction(user, "AAAA", "Edit");
      await moveNoteToArchiveAndSave(user);
      await waitForTextRemoved("AAAA");

      {
        const anchor = container.querySelector(".table-focus-anchor");
        await waitFor(() => {
          expect(anchor).toHaveFocus();
        });
      }
    },
  runCloseEditFocusTest =
    async function runCloseEditFocusTest(): Promise<void> {
      const user = await openTable();

      await focusTableRow("BBBB");
      await user.keyboard("e");

      await user.click(await screen.findByRole("button", { name: "Close" }));

      await expectFocusedRow("BBBB");
    },
  runCloseAfterStepFocusTest =
    async function runCloseAfterStepFocusTest(): Promise<void> {
      const user = await openTable();

      await focusTableRow("AAAA");
      await user.keyboard("e");

      await user.click(
        await screen.findByRole("button", { name: "Edit next note" }),
      );
      await user.click(await screen.findByRole("button", { name: "Close" }));

      await expectFocusedRow("BBBB");
    },
  runSaveEditFocusTest = async function runSaveEditFocusTest(): Promise<void> {
    const user = await openTable();

    await focusTableRow("BBBB");
    await user.keyboard("e");

    await user.click(
      await screen.findByRole("button", { name: "Save & close" }),
    );

    await expectFocusedRow("BBBB");
  },
  registerEditSaveTestsOne = function registerEditSaveTestsOne(): void {
    test("a save that leaves the note out of view is a no-op", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveLeavesNoteTest);
    });

    test("a save that empties the view focuses the table anchor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveEmptiesViewTest);
    });

    test("closing the edit form focuses the note being edited", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCloseEditFocusTest);
    });
  },
  registerEditSaveTestsTwo = function registerEditSaveTestsTwo(): void {
    test("closing after stepping to the next note focuses that note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCloseAfterStepFocusTest);
    });

    test("saving an edit focuses the edited note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSaveEditFocusTest);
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

describe("the note editor hands the cursor back", () => {
  registerEditSaveTestsOne();
  registerEditSaveTestsTwo();
});
