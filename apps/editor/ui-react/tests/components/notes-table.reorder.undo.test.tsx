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
  } = feedbackSupportModule;

describe("notes table reorder undo controls", () => {
  test("a committed drag announces its landed position and offers undo", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("a committed keyboard move announces the same position and offers undo", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("a second reorder replaces the one undo target", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("a failed save leaves the previous undo offer alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({
          failOnCall: 2,
          notes: sampleNotes(),
        });

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await screen.findByRole("button", { name: "Undo" });

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await expectSaveErrorShown();
      await waitForRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);

      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );

      await clickUndoAndExpectOrder(user, [1, 2, THIRD_NOTE_ID]);
    });
  });

  test("changing the sort hides undo instead of saving an order it cannot show", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await screen.findByRole("button", { name: "Undo" });

      await user.click(screen.getByRole("button", { name: "Company" }));
      await waitForUndoHidden();

      expect(reorderNotes).toHaveBeenCalledTimes(1);
    });
  });

  test("a failed undo keeps the offer and restores the committed order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({
          failOnCall: 2,
          notes: sampleNotes(),
        });

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await screen.findByRole("button", { name: "Undo" });

      await user.click(screen.getByRole("button", { name: "Undo" }));
      await expectSaveErrorShown();
      await waitForRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);

      // The undo did not land, so the offer it came from is still valid.
      expect(container.querySelector(".table-footer-status")).toHaveTextContent(
        "Moved to position 2",
      );

      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    });
  });

  test("deleting a row withdraws the undo offer", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("undo is not offered while an order save is in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { resolveNextSave } = mockSequentialReorderSaves(sampleNotes()),
        { container } = renderTable();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await screen.findByRole("button", { name: "Undo" });

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledTimes(2);
      });

      expectSavingWithoutUndo();

      act(() => {
        resolveNextSave();
      });
      await screen.findByRole("button", { name: "Undo" });
    });
  });
});
