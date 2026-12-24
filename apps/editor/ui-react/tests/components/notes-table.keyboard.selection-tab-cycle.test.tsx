import { describe, expect, test, vi } from "vitest";
import coreSupportModule from "./notes-table.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import selectionSupportModule from "./notes-table.keyboard.selection.support";
import tableSupportModule from "./notes-table.keyboard.table.support";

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
    await import("./notes-table.keyboard.virtualizer");
  return virtualizerModule;
});

const {
    actionsButtonFor,
    barControl,
    checkboxFor,
    clickRowCheckbox,
    findSelectionBar,
    tabToControl,
  } = coreSupportModule,
  { rowWithText, setupTable, setupTest, threeNotes } = tableSupportModule,
  {
    clickCheckboxAndLoadBar,
    getSelectionBarControls,
    selectRowAndMoveCursorDown,
    tabThroughRemainingBarControls,
  } = selectionSupportModule,
  tabAfterCheckboxSelection =
    async function tabAfterCheckboxSelection(): Promise<void> {
      const user = setupTable(threeNotes);

      await clickRowCheckbox(user, "AAAA");

      {
        const bar = await findSelectionBar(),
          moveDown = barControl(bar, "Move 1 selected note down");

        await tabToControl(user, moveDown);
      }
    },
  tabWalksMoveDown = async function tabWalksMoveDown(): Promise<void> {
    const user = setupTable(threeNotes),
      controls = await clickCheckboxAndLoadBar(user, "AAAA"),
      moveDown = barControl(controls.bar, "Move 1 selected note down");

    await tabToControl(user, moveDown);
    await tabToControl(user, controls.tagsButton);
    await tabToControl(user, controls.ownershipButton);
    await tabToControl(user, controls.deleteButton);
    await tabToControl(user, controls.clearButton);

    // A mouse selection leaves no live row cursor, so the exit targets the
    // Row selected most recently.
    await user.tab();

    expect(checkboxFor("AAAA")).toHaveFocus();
  },
  movingRowCursorSelection =
    async function movingRowCursorSelection(): Promise<void> {
      const user = setupTable(threeNotes),
        firstRow = await rowWithText("AAAA"),
        secondRow = await rowWithText("BBBB");

      await selectRowAndMoveCursorDown(user, firstRow, secondRow);

      {
        const controls = await getSelectionBarControls(),
          moveDown = barControl(controls.bar, "Move 1 selected note down");

        await tabToControl(user, moveDown);

        expect(secondRow).toHaveClass("table-row-link--active");

        await tabThroughRemainingBarControls(user, controls);
        await tabToControl(user, checkboxFor("BBBB"));
      }
    },
  selectAllAlsoPuts = async function selectAllAlsoPuts(): Promise<void> {
    const user = setupTable(threeNotes);

    await user.click(
      await screen.findByRole("checkbox", {
        name: "Select all visible rows",
      }),
    );

    {
      const controls = await getSelectionBarControls();
      await tabThroughRemainingBarControls(user, controls);

      // With no cursor, the exit is the row selected most recently, which for
      // Select-all is the last row in the current view.
      await user.tab();

      expect(checkboxFor("CCCC")).toHaveFocus();
    }
  },
  shiftTabFirstBar = async function shiftTabFirstBar(): Promise<void> {
    const user = setupTable(threeNotes),
      firstRow = await rowWithText("AAAA");

    firstRow.focus();
    await user.keyboard(" ");

    {
      const controls = await getSelectionBarControls(),
        moveDown = barControl(controls.bar, "Move 1 selected note down");

      await tabToControl(user, moveDown);
      await user.tab({ shift: true });

      expect(actionsButtonFor("AAAA")).toHaveFocus();
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    }
  },
  focusMovingOutsideTable =
    async function focusMovingOutsideTable(): Promise<void> {
      const user = setupTable(threeNotes);

      await clickRowCheckbox(user, "AAAA");

      {
        const controls = await getSelectionBarControls(),
          search = screen.getByRole("searchbox");

        await user.click(search);

        expect(search).toHaveFocus();

        await user.tab();

        expect(controls.deleteButton).not.toHaveFocus();
      }
    },
  registerSelectionActionsTabA = function registerSelectionActionsTabA(): void {
    test("tab after a checkbox selection lands on the bar's first action", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tabAfterCheckboxSelection);
    });

    test("tab walks Move down, Tags, Ownership, Delete, Clear, then the last selected row's checkbox", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tabWalksMoveDown);
    });

    test("moving the row cursor while a selection exists re-arms the bar", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, movingRowCursorSelection);
    });
  },
  registerSelectionActionsTabB = function registerSelectionActionsTabB(): void {
    test("select-all also puts the bar first in the tab cycle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, selectAllAlsoPuts);
    });

    test("shift+Tab from the first bar action goes to the cursor row's actions button", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftTabFirstBar);
    });

    test("focus moving outside the table disarms the jump to the bar", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, focusMovingOutsideTable);
    });
  };

describe("selection actions tab cycle", () => {
  registerSelectionActionsTabA();
  registerSelectionActionsTabB();
});
