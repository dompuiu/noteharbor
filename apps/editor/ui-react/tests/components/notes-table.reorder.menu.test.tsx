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
    expectBulkBarMovesDisabled,
    expectFirstRowMenuEdgeState,
    moveRowThroughMenu,
    moveRowViaMenu,
    openRowMenuAndRefocusTrigger,
  } = menuSupportModule,
  expectRowMenuWithoutMoveItems = async function expectRowMenuWithoutMoveItems(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for AAAA" }));
    const menu = await screen.findByRole("menu", {
      name: "Actions for AAAA",
    });

    expect(
      within(menu).queryByRole("menuitem", { name: "Move up" }),
    ).not.toBeInTheDocument();
    expect(
      within(menu).queryByRole("menuitem", { name: "Move down" }),
    ).not.toBeInTheDocument();
  },
  expectReorderCalledOnce = async function expectReorderCalledOnce(
    ids: readonly number[],
  ): Promise<void> {
    await waitForReorderCall(ids);

    expect(reorderNotes).toHaveBeenCalledTimes(1);
  },
  expectSelectionCheckedAfterMove =
    function expectSelectionCheckedAfterMove(): void {
      expect(screen.getByLabelText("Select BBBB")).toBeChecked();
      expect(screen.getByLabelText("Select CCCC")).toBeChecked();

      expectBulkBarMovesDisabled();
    },
  rowMenuHidesMove = async function rowMenuHidesMove(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("AAAA");
    await user.click(screen.getByRole("button", { name: "Company" }));
    await expectRowMenuWithoutMoveItems(user);
  },
  rowMenuDisablesEdge = async function rowMenuDisablesEdge(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

    await screen.findByText("AAAA");
    await expectFirstRowMenuEdgeState(user);
    await moveRowViaMenu(container, user);
    expectSelectionCheckedAfterMove();
    await expectReorderCalledOnce([
      1,
      2,
      FOURTH_NOTE_ID,
      THIRD_NOTE_ID,
      FIFTH_NOTE_ID,
    ]);
  },
  expectRowsAfterMenuUp = function expectRowsAfterMenuUp(
    container: LockedHTMLElement,
  ): void {
    expect(rowDenominations(container)).toStrictEqual([
      "AAAA",
      "BBBB",
      "CCCC",
      "EEEE",
      "DDDD",
    ]);
  },
  menuRowOutsideSelection =
    async function menuRowOutsideSelection(): Promise<void> {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select CCCC"));
      await moveRowThroughMenu(user, "EEEE", "Move up");
      expectRowsAfterMenuUp(container);
      await expectReorderCalledOnce([
        1,
        2,
        THIRD_NOTE_ID,
        FIFTH_NOTE_ID,
        FOURTH_NOTE_ID,
      ]);
    },
  openRowMenuKeys = async function openRowMenuKeys(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");
    await openRowMenuAndRefocusTrigger(user);
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(reorderNotes).not.toHaveBeenCalled();
    expect(rowDenominations(container)).toStrictEqual(["AAAA", "BBBB", "CCCC"]);
  },
  registerNotesTableReorderA = function registerNotesTableReorderA(): void {
    test("the row menu hides the move items when the view cannot reorder", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, rowMenuHidesMove);
    });

    test("the row menu disables the edge moves and moves only its row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, rowMenuDisablesEdge);
    });

    test("the menu on a row outside the selection moves that row alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, menuRowOutsideSelection);
    });
  },
  registerNotesTableReorderB = function registerNotesTableReorderB(): void {
    test("an open row menu keeps its keys instead of reordering the row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, openRowMenuKeys);
    });
  };

describe("notes table reorder row menu", () => {
  registerNotesTableReorderA();
  registerNotesTableReorderB();
});
