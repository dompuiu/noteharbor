import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import dragSupportModule from "./notes-table.reorder.drag-support";
import feedbackSupportModule from "./notes-table.reorder.feedback-support";
import reorderSupportModule from "./notes-table.reorder.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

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
    await import("./notes-table.reorder.virtualizer");

  return virtualizerModule;
});

const {
    THIRD_NOTE_ID,
    deleteNote,
    renderTable,
    renderTableWithNotes,
    reorderNotes,
    rowDenominations,
    sampleNotes,
    setupTest,
  } = reorderSupportModule,
  { dragFirstNoteToLast } = dragSupportModule,
  {
    clickUndoAndExpectOrder,
    deleteSelectedRowAndConfirm,
    expectCommittedDragFeedback,
    expectMoveFeedback,
    expectSaveErrorShown,
    expectSavingWithoutUndo,
    focusAndMoveDown,
    mockSequentialReorderSaves,
    pressAltDownAndWait,
    waitForFooterStatus,
    waitForLastReorder,
    waitForRowDenominations,
    waitForUndoHidden,
  } = feedbackSupportModule,
  moveFirstNoteAndAwaitUndo = async function moveFirstNoteAndAwaitUndo(
    user: ReturnType<typeof userEvent.setup>,
    container: LockedHTMLElement,
  ): Promise<void> {
    await screen.findByText("AAAA");
    await focusAndMoveDown(container, user);
    await screen.findByRole("button", { name: "Undo" });
  },
  committedDragAnnouncesLanded =
    async function committedDragAnnouncesLanded(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({ notes: sampleNotes() });

      await screen.findByText("AAAA");
      await dragFirstNoteToLast(container);
      await expectCommittedDragFeedback(container);

      await clickUndoAndExpectOrder(user, [1, 2, THIRD_NOTE_ID]);

      expect(rowDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
      ]);

      await waitForUndoHidden();
    },
  committedKeyboardMoveAnnounces =
    async function committedKeyboardMoveAnnounces(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await expectMoveFeedback(
        container,
        "Moved to position 2 of 3",
        "Moved to position 2",
      );

      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    },
  secondReorderReplacesOne =
    async function secondReorderReplacesOne(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await waitForLastReorder([2, 1, THIRD_NOTE_ID]);
      await screen.findByRole("button", { name: "Undo" });

      await pressAltDownAndWait(user, [2, THIRD_NOTE_ID, 1]);
      await waitForFooterStatus(container, "Moved to position 3");
      await clickUndoAndExpectOrder(user, [2, 1, THIRD_NOTE_ID]);

      expect(rowDenominations(container)).toStrictEqual([
        "BBBB",
        "AAAA",
        "CCCC",
      ]);
    },
  failedSavePreviousUndo =
    async function failedSavePreviousUndo(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({
          failOnCall: 2,
          notes: sampleNotes(),
        });

      await moveFirstNoteAndAwaitUndo(user, container);
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await expectSaveErrorShown();
      await waitForRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);

      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );

      await clickUndoAndExpectOrder(user, [1, 2, THIRD_NOTE_ID]);
    },
  changingSortHidesUndo =
    async function changingSortHidesUndo(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await screen.findByRole("button", { name: "Undo" });

      await user.click(screen.getByRole("button", { name: "Company" }));
      await waitForUndoHidden();

      expect(reorderNotes).toHaveBeenCalledTimes(1);
    },
  failedUndoOfferRestores =
    async function failedUndoOfferRestores(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({
          failOnCall: 2,
          notes: sampleNotes(),
        });

      await moveFirstNoteAndAwaitUndo(user, container);
      await user.click(screen.getByRole("button", { name: "Undo" }));
      await expectSaveErrorShown();
      await waitForRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);

      // The undo did not land, so the offer it came from is still valid.
      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );

      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    },
  deletingRowWithdrawsUndo =
    async function deletingRowWithdrawsUndo(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await screen.findByRole("button", { name: "Undo" });

      await deleteSelectedRowAndConfirm(user);
      await waitFor(() => {
        expect(deleteNote).toHaveBeenCalledWith(THIRD_NOTE_ID, 1);
      });
      await waitForUndoHidden();

      expect(reorderNotes).toHaveBeenCalledTimes(1);
    },
  undoOfferedOrderSave = async function undoOfferedOrderSave(): Promise<void> {
    const user = userEvent.setup(),
      { resolveNextSave } = mockSequentialReorderSaves(sampleNotes()),
      { container } = renderTable();

    await moveFirstNoteAndAwaitUndo(user, container);
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledTimes(2);
    });

    expectSavingWithoutUndo();

    act(() => {
      resolveNextSave();
    });
    await screen.findByRole("button", { name: "Undo" });
  },
  registerNotesTableReorderA = function registerNotesTableReorderA(): void {
    test("a committed drag announces its landed position and offers undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, committedDragAnnouncesLanded);
    });

    test("a committed keyboard move announces the same position and offers undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, committedKeyboardMoveAnnounces);
    });

    test("a second reorder replaces the one undo target", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, secondReorderReplacesOne);
    });
  },
  registerNotesTableReorderB = function registerNotesTableReorderB(): void {
    test("a failed save leaves the previous undo offer alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedSavePreviousUndo);
    });

    test("changing the sort hides undo instead of saving an order it cannot show", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, changingSortHidesUndo);
    });

    test("a failed undo keeps the offer and restores the committed order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedUndoOfferRestores);
    });
  },
  registerNotesTableReorderC = function registerNotesTableReorderC(): void {
    test("deleting a row withdraws the undo offer", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, deletingRowWithdrawsUndo);
    });

    test("undo is not offered while an order save is in flight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, undoOfferedOrderSave);
    });
  };

describe("notes table reorder undo controls", () => {
  registerNotesTableReorderA();
  registerNotesTableReorderB();
  registerNotesTableReorderC();
});
