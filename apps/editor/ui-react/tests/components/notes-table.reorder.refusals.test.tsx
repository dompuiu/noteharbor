import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import feedbackSupportModule from "./notes-table.reorder.feedback-support";
import filterBarModule from "../support/filter-bar";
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

const { chooseFilterField } = filterBarModule,
  {
    THIRD_NOTE_ID,
    focusRow,
    renderTable,
    reorderNotes,
    rowDenominations,
    rowFor,
    setupTest,
  } = reorderSupportModule,
  { focusAndMoveDown } = feedbackSupportModule,
  {
    expectFailedKeyboardSaveRolledBack,
    mockRejectableReorder,
    waitForReorderCall,
  } = keyboardSupportModule,
  expectReorderAnnouncement = async function expectReorderAnnouncement(
    container: LockedHTMLElement,
    text: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(container.querySelector(".table-announcer")).toHaveTextContent(
        text,
      );
    });
  },
  expectRowDenominations = function expectRowDenominations(
    container: LockedHTMLElement,
    expected: readonly string[],
  ): void {
    expect(rowDenominations(container)).toStrictEqual(expected);
  },
  filteredViewRefusesMove =
    async function filteredViewRefusesMove(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("AAAA");
      await chooseFilterField(user, "Denomination");
      await user.type(
        screen.getByRole("searchbox", { name: "Filter Denomination" }),
        "AAAA{Enter}",
      );
      focusRow(container, "AAAA");

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(reorderNotes).not.toHaveBeenCalled();

      expectRowDenominations(container, ["AAAA"]);
      await expectReorderAnnouncement(container, "Clear filters to reorder");
    },
  nonDefaultSortRefuses =
    async function nonDefaultSortRefuses(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByRole("button", { name: "Company" }));
      focusRow(container, "AAAA");

      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(reorderNotes).not.toHaveBeenCalled();

      expectRowDenominations(container, ["AAAA", "BBBB", "CCCC"]);
      await expectReorderAnnouncement(
        container,
        "Sort by # ascending to reorder",
      );
    },
  failedKeyboardSaveRolls =
    async function failedKeyboardSaveRolls(): Promise<void> {
      const user = userEvent.setup(),
        { rejectSave } = mockRejectableReorder(),
        { container } = renderTable();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);

      // The optimistic move lands at once...
      expectRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);
      await waitForReorderCall([2, 1, THIRD_NOTE_ID]);
      expectRowDenominations(container, ["BBBB", "AAAA", "CCCC"]);

      // ...and the rejection restores the order from before the move.
      act(() => {
        rejectSave(new Error("Order could not be saved"));
      });
      await expectFailedKeyboardSaveRolledBack(container);
    },
  shiftUpDownOrder = async function shiftUpDownOrder(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("BBBB");
    focusRow(container, "BBBB");

    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toStrictEqual(["AAAA", "BBBB", "CCCC"]);
    expect(rowFor(container, "BBBB")).toHaveFocus();
  },
  registerNotesTableReorderA = function registerNotesTableReorderA(): void {
    test("a filtered view refuses the move and announces why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, filteredViewRefusesMove);
    });

    test("a non-default sort refuses the move and announces the sort hint", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, nonDefaultSortRefuses);
    });

    test("a failed keyboard save rolls the order back and says why", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedKeyboardSaveRolls);
    });
  },
  registerNotesTableReorderB = function registerNotesTableReorderB(): void {
    test("shift+Up/Down still leaves the order alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftUpDownOrder);
    });
  };

describe("notes table reorder refusals", () => {
  registerNotesTableReorderA();
  registerNotesTableReorderB();
});
