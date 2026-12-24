import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import dragSupportModule from "./notes-table.reorder.drag-support";
import feedbackSupportModule from "./notes-table.reorder.feedback-support";
import keyboardSupportModule from "./notes-table.reorder.keyboard-support";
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
    FIFTH_NOTE_ID,
    FOURTH_NOTE_ID,
    THIRD_NOTE_ID,
    focusRow,
    note,
    renderTable,
    renderTableWithNotes,
    reorderNotes,
    rowDenominations,
    rowFor,
    sampleFiveNotes,
    setupTest,
  } = reorderSupportModule,
  { dragPointerRowToTarget } = dragSupportModule,
  {
    expectFirstRowReorderShortcut,
    expectMovedAltDownState,
    expectMovedRowFocused,
    waitForLastReorder,
  } = feedbackSupportModule,
  {
    expectGappedSelectionMoveRefused,
    selectRangeAndMoveDown,
    waitForReorderCall,
  } = keyboardSupportModule,
  expectRunOrderAndFocus = function expectRunOrderAndFocus(
    container: LockedHTMLElement,
  ): void {
    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "DDDD",
      "BBBB",
      "CCCC",
      "EEEE",
    ]);
    expect(rowFor(container, "CCCC")).toHaveFocus();
  },
  expectRunReorderCall = async function expectRunReorderCall(): Promise<void> {
    await waitForReorderCall([
      1,
      FOURTH_NOTE_ID,
      2,
      THIRD_NOTE_ID,
      FIFTH_NOTE_ID,
    ]);

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  },
  droppingRowKeyboardCursor =
    async function droppingRowKeyboardCursor(): Promise<void> {
      // The server echoes the reordered notes back; the rows stay mounted.
      vi.mocked(reorderNotes).mockResolvedValue({
        notes: [note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC"), note(1, "AAAA")],
      });
      const { container } = renderTable();

      await dragPointerRowToTarget(container);
      await waitForReorderCall([2, THIRD_NOTE_ID, 1]);
      await expectMovedRowFocused(container);
    },
  altDownSavesNew = async function altDownSavesNew(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTableWithNotes();

    await screen.findByText("AAAA");
    expectFirstRowReorderShortcut(container);

    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expectMovedAltDownState(container);
    await waitForLastReorder([2, 1, THIRD_NOTE_ID]);

    expect(reorderNotes).toHaveBeenCalledTimes(1);
    expect(rowFor(container, "AAAA")).toHaveFocus();
  },
  altUpSavesNew = async function altUpSavesNew(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("CCCC");
    focusRow(container, "CCCC");

    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");

    expect(rowDenominations(container)).toStrictEqual(["AAAA", "CCCC", "BBBB"]);
    expect(rowFor(container, "CCCC")).toHaveFocus();

    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith([1, THIRD_NOTE_ID, 2], 1);
    });

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  },
  gappedSelectionRefusesKeyboard =
    async function gappedSelectionRefusesKeyboard(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

      await screen.findByText("AAAA");
      await expectGappedSelectionMoveRefused(container, user);
    },
  runPastNeighbourOne = async function runPastNeighbourOne(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

    await screen.findByText("AAAA");
    await selectRangeAndMoveDown(container, user);
    expectRunOrderAndFocus(container);
    await expectRunReorderCall();
  },
  runEitherEdgeNo = async function runEitherEdgeNo(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    focusRow(container, "AAAA");
    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");

    focusRow(container, "CCCC");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toStrictEqual(["AAAA", "BBBB", "CCCC"]);
  },
  registerNotesTableReorderA = function registerNotesTableReorderA(): void {
    test("dropping a row moves the keyboard cursor to its new place", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, droppingRowKeyboardCursor);
    });

    test("alt+Down saves the new order and focus follows the moved row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, altDownSavesNew);
    });

    test("alt+Up saves the new order and keeps the cursor on the moved row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, altUpSavesNew);
    });
  },
  registerNotesTableReorderB = function registerNotesTableReorderB(): void {
    test("a gapped selection refuses the keyboard move and announces why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, gappedSelectionRefusesKeyboard);
    });

    test("the run moves past a neighbour as one block", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runPastNeighbourOne);
    });

    test("a run at either edge is a no-op with no request", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEitherEdgeNo);
    });
  };

describe("notes table reorder keyboard moves", () => {
  registerNotesTableReorderA();
  registerNotesTableReorderB();
});
