import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import coreSupportModule from "./notes-table.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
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
    checkboxFor,
    clickRowCheckbox,
    selectionBarRegion,
    tabToControl,
  } = coreSupportModule,
  { rowWithText, setupTable, setupTableView, setupThreeNotes, threeNotes } =
    tableSupportModule,
  {
    escapeActionsMenuKeepsSelection,
    escapeClearsSelectAllHeader,
    escapeSelectionReturnsToActions,
    getSelectionBarControls,
    openRowActionsMenu,
    tabToSelectionBarButton,
  } = selectionSupportModule;

describe("escape clears the selection from fields and bars", () => {
  test("escape in the search field keeps the selection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = setupTable(threeNotes);

      await clickRowCheckbox(user, "AAAA");

      {
        const search = screen.getByRole("searchbox", {
          name: "Filter Catalog",
        });

        await user.type(search, "AAA");
        await user.keyboard("{Escape}");

        expect(search).not.toHaveFocus();
        expect(selectionBarRegion()).toBeInTheDocument();
        expect(checkboxFor("AAAA")).toBeChecked();
      }
    });
  });

  test("tab after clearing the selection enters the row's checkbox", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = setupTable(threeNotes),
        row = await rowWithText("AAAA");

      row.focus();
      await user.keyboard(" ");

      expect(checkboxFor("AAAA")).toBeChecked();

      await user.keyboard("{Escape}");

      expect(selectionBarRegion()).not.toBeInTheDocument();
      expect(row).toHaveFocus();

      await user.tab();

      expect(checkboxFor("AAAA")).toHaveFocus();
    });
  });

  test("escape in the bar clears the selection and returns to the cursor row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = setupTable(threeNotes),
        row = await rowWithText("AAAA");

      row.focus();
      await user.keyboard(" ");
      await tabToSelectionBarButton(user, "Move 1 selected note down");
      await user.keyboard("{Escape}");

      expect(selectionBarRegion()).not.toBeInTheDocument();
      expect(row).toHaveFocus();
      expect(row).toHaveClass("table-row-link--active");
      expect(checkboxFor("AAAA")).not.toBeChecked();
    });
  });

  test("escape in the bar without a cursor returns to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const { user, view } = setupTableView();

      await user.click(
        await screen.findByRole("checkbox", {
          name: "Select all visible rows",
        }),
      );

      {
        const controls = await getSelectionBarControls();

        await tabToControl(user, controls.tagsButton);
        await tabToControl(user, controls.ownershipButton);
        await tabToControl(user, controls.deleteButton);
        await user.keyboard("{Escape}");

        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).toHaveFocus();
      }
    });
  });

  test("escape on select-all clears the selection before leaving the header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = setupTable(threeNotes),
        selectAll = await screen.findByRole("checkbox", {
          name: "Select all visible rows",
        }),
        firstRow = await rowWithText("AAAA");

      await escapeClearsSelectAllHeader(user, selectAll);

      // With the selection gone the header's own Escape takes over again.
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(firstRow).toHaveFocus();
      });
    });
  });

  test("the actions menu closes before the selection clears", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = setupTable(threeNotes),
        row = await rowWithText("AAAA");

      row.focus();
      await user.keyboard(" ");

      {
        const actionsButton = actionsButtonFor("AAAA");

        await openRowActionsMenu(user, actionsButton, "Actions for AAAA");
        await escapeActionsMenuKeepsSelection(user, actionsButton, "AAAA");
        await escapeSelectionReturnsToActions(user, actionsButton, "AAAA");

        expect(row).toHaveClass("table-row-link--active");
      }
    });
  });
});
