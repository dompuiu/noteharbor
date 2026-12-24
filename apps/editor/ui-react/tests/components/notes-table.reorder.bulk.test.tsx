import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import keyboardSupportModule from "./notes-table.reorder.keyboard-support";
import menuSupportModule from "./notes-table.reorder.menu-support";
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
    renderTable,
    renderTableWithNotes,
    reorderNotes,
    rowDenominations,
    sampleFiveNotes,
    setupTest,
  } = reorderSupportModule,
  { waitForReorderCall } = keyboardSupportModule,
  {
    bulkMoveDownWhileSaving,
    expectBulkBottomEdgeDisabled,
    expectBulkTopEdgeDisabled,
    expectGappedBulkBarDisabled,
    mockDeferredBulkReorder,
    selectAndBulkMoveDown,
  } = menuSupportModule,
  bulkBarContiguousSelection =
    async function bulkBarContiguousSelection(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

      await screen.findByText("AAAA");
      await selectAndBulkMoveDown(container, user);
      await waitForReorderCall([
        1,
        FOURTH_NOTE_ID,
        2,
        THIRD_NOTE_ID,
        FIFTH_NOTE_ID,
      ]);

      expect(reorderNotes).toHaveBeenCalledTimes(1);
    },
  bulkMoveStaysMounted = async function bulkMoveStaysMounted(): Promise<void> {
    const user = userEvent.setup(),
      { resolveNextSave } = mockDeferredBulkReorder(sampleFiveNotes()),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    await bulkMoveDownWhileSaving(container, user, resolveNextSave);
  },
  bulkBarRefusesGapped = async function bulkBarRefusesGapped(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

    await screen.findByText("AAAA");
    await user.click(screen.getByLabelText("Select AAAA"));
    await user.click(screen.getByLabelText("Select CCCC"));
    expectGappedBulkBarDisabled();

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "BBBB",
      "CCCC",
      "DDDD",
      "EEEE",
    ]);
  },
  bulkBarDisablesMove = async function bulkBarDisablesMove(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByLabelText("Select AAAA"));
    await user.click(screen.getByLabelText("Select BBBB"));
    expectBulkTopEdgeDisabled();

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toStrictEqual(["AAAA", "BBBB", "CCCC"]);
  },
  bulkBarDisablesMoveCase =
    async function bulkBarDisablesMoveCase(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select DDDD"));
      await user.click(screen.getByLabelText("Select EEEE"));
      expectBulkBottomEdgeDisabled();

      expect(reorderNotes).not.toHaveBeenCalled();
      expect(rowDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "DDDD",
        "EEEE",
      ]);
    },
  bulkBarHidesMove = async function bulkBarHidesMove(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByRole("button", { name: "Company" }));
    await user.click(screen.getByLabelText("Select AAAA"));

    {
      const bar = screen.getByRole("region", { name: "Selection actions" });

      expect(
        within(bar).queryByRole("button", {
          name: /^Move 1 selected note/,
        }),
      ).not.toBeInTheDocument();
    }
  },
  registerNotesTableReorderA = function registerNotesTableReorderA(): void {
    test("the bulk bar moves a contiguous selection as one block", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, bulkBarContiguousSelection);
    });

    test("the bulk move stays mounted and focused while the save is in flight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, bulkMoveStaysMounted);
    });

    test("the bulk bar refuses a gapped selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, bulkBarRefusesGapped);
    });
  },
  registerNotesTableReorderB = function registerNotesTableReorderB(): void {
    test("the bulk bar disables the move that is already at the edge", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, bulkBarDisablesMove);
    });

    test("the bulk bar disables the move at the bottom edge", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, bulkBarDisablesMoveCase);
    });

    test("the bulk bar hides its move buttons when the view cannot reorder", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, bulkBarHidesMove);
    });
  };

describe("notes table reorder bulk bar", () => {
  registerNotesTableReorderA();
  registerNotesTableReorderB();
});
