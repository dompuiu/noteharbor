import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import coreSupportModule from "./notes-table.keyboard.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

const {
    barControl,
    checkboxFor,
    clickRowCheckbox,
    clickRowCheckboxes,
    findSelectionBar,
    selectionBarRegion,
    tabToControl,
  } = coreSupportModule,
  openRowActionsMenu = async function openRowActionsMenu(
    user: UserEvent,
    actionsButton: LockedHTMLElement,
    menuName: string,
  ): Promise<void> {
    actionsButton.focus();
    await user.keyboard("{Enter}");

    await expect(
      screen.findByRole("menu", { name: menuName }),
    ).resolves.toBeInTheDocument();
  },
  cancelDeleteDialog = async function cancelDeleteDialog(
    user: UserEvent,
  ): Promise<void> {
    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByRole("heading", { name: "Delete ZZTEST?" }),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  },
  deleteDialogFromActions = async function deleteDialogFromActions(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    const deleteItem = await screen.findByRole("menuitem", {
      name: "Delete",
    });
    deleteItem.focus();

    expect(deleteItem).toHaveFocus();

    await user.keyboard("{Enter}");
    await cancelDeleteDialog(user);
  },
  getSelectionBarControls = async function getSelectionBarControls(): Promise<{
    bar: HTMLElement;
    clearButton: HTMLElement;
    deleteButton: HTMLElement;
    ownershipButton: HTMLElement;
    tagsButton: HTMLElement;
  }> {
    const bar = await findSelectionBar();

    return {
      bar,
      clearButton: barControl(bar, "Clear selection"),
      deleteButton: barControl(bar, "Delete"),
      ownershipButton: barControl(bar, "Ownership…"),
      tagsButton: barControl(bar, "Tags…"),
    };
  },
  clickCheckboxAndLoadBar = async function clickCheckboxAndLoadBar(
    user: UserEvent,
    denomination: string,
  ): Promise<{
    bar: HTMLElement;
    clearButton: HTMLElement;
    deleteButton: HTMLElement;
    ownershipButton: HTMLElement;
    tagsButton: HTMLElement;
  }> {
    await clickRowCheckbox(user, denomination);
    return getSelectionBarControls();
  },
  tabThroughRemainingBarControls =
    async function tabThroughRemainingBarControls(
      user: UserEvent,
      controls: {
        readonly clearButton: LockedHTMLElement;
        readonly deleteButton: LockedHTMLElement;
        readonly ownershipButton: LockedHTMLElement;
        readonly tagsButton: LockedHTMLElement;
      },
    ): Promise<void> {
      await tabToControl(user, controls.tagsButton);
      await tabToControl(user, controls.ownershipButton);
      await tabToControl(user, controls.deleteButton);
      await tabToControl(user, controls.clearButton);
    },
  tabToSelectionBarButton = async function tabToSelectionBarButton(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    const bar = await findSelectionBar();
    await user.tab();

    expect(within(bar).getByRole("button", { name })).toHaveFocus();
  },
  selectRowAndMoveCursorDown = async function selectRowAndMoveCursorDown(
    user: UserEvent,
    firstRow: LockedHTMLTableRowElement,
    secondRow: LockedHTMLTableRowElement,
  ): Promise<void> {
    firstRow.focus();
    await user.keyboard(" ");

    expect(checkboxFor("AAAA")).toBeChecked();

    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(secondRow).toHaveFocus();
    });
  },
  selectByMouseAndFocusBarButton =
    async function selectByMouseAndFocusBarButton(
      user: UserEvent,
      denominations: readonly string[],
      buttonName: string,
    ): Promise<void> {
      await clickRowCheckboxes(user, denominations);
      await tabToSelectionBarButton(user, buttonName);
    },
  expectSelectionClearedFromAnchor = function expectSelectionClearedFromAnchor(
    container: LockedHTMLElement,
  ): void {
    expect(selectionBarRegion()).not.toBeInTheDocument();
    expect(checkboxFor("AAAA")).not.toBeChecked();
    expect(container.querySelector(".table-focus-anchor")).toHaveFocus();
  },
  verifySpaceSelectsFocusedRow = async function verifySpaceSelectsFocusedRow(
    user: UserEvent,
    row: LockedHTMLTableRowElement,
    denomination: string,
  ): Promise<void> {
    row.focus();
    await user.keyboard(" ");

    expect(checkboxFor(denomination)).toBeChecked();
    expect(selectionBarRegion()).toBeInTheDocument();
    expect(row).toHaveClass("table-row-link--active");
  },
  verifyEscapeClearsSelectionKeepsCursor =
    async function verifyEscapeClearsSelectionKeepsCursor(
      user: UserEvent,
      row: LockedHTMLTableRowElement,
      denomination: string,
    ): Promise<void> {
      await user.keyboard("{Escape}");

      expect(checkboxFor(denomination)).not.toBeChecked();
      expect(selectionBarRegion()).not.toBeInTheDocument();
      expect(row).toHaveFocus();
      expect(row).toHaveClass("table-row-link--active");
    },
  verifyMouseSelectionShowsBar = async function verifyMouseSelectionShowsBar({
    rowA,
    rowB,
    user,
  }: {
    readonly rowA: LockedHTMLTableRowElement;
    readonly rowB: LockedHTMLTableRowElement;
    readonly user: UserEvent;
  }): Promise<void> {
    await user.click(checkboxFor("AAAA"));
    await user.click(checkboxFor("BBBB"));

    expect(selectionBarRegion()).toBeInTheDocument();
    expect(rowA).not.toHaveClass("table-row-link--active");
    expect(rowB).not.toHaveClass("table-row-link--active");
  },
  verifyMouseSelectionEscape = async function verifyMouseSelectionEscape({
    container,
    rowA,
    rowB,
    user,
  }: {
    readonly container: LockedHTMLElement;
    readonly rowA: LockedHTMLTableRowElement;
    readonly rowB: LockedHTMLTableRowElement;
    readonly user: UserEvent;
  }): Promise<void> {
    await user.keyboard("{Escape}");

    expect(selectionBarRegion()).not.toBeInTheDocument();
    expect(container.querySelector(".table-focus-anchor")).toHaveFocus();
    expect(rowA).not.toHaveClass("table-row-link--active");
    expect(rowB).not.toHaveClass("table-row-link--active");
  },
  escapeClearsSelectAllHeader = async function escapeClearsSelectAllHeader(
    user: UserEvent,
    selectAll: LockedHTMLElement,
  ): Promise<void> {
    await user.click(domTypeGuards.requireElement(selectAll));

    expect(selectAll).toBeChecked();
    expect(selectionBarRegion()).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(selectionBarRegion()).not.toBeInTheDocument();
    expect(selectAll).not.toBeChecked();
    expect(selectAll).toHaveFocus();
  },
  escapeActionsMenuKeepsSelection =
    async function escapeActionsMenuKeepsSelection(
      user: UserEvent,
      actionsButton: LockedHTMLElement,
      denomination: string,
    ): Promise<void> {
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(actionsButton).toHaveFocus();
      expect(checkboxFor(denomination)).toBeChecked();
      expect(selectionBarRegion()).toBeInTheDocument();
    },
  escapeSelectionReturnsToActions =
    async function escapeSelectionReturnsToActions(
      user: UserEvent,
      actionsButton: LockedHTMLElement,
      denomination: string,
    ): Promise<void> {
      await user.keyboard("{Escape}");

      expect(selectionBarRegion()).not.toBeInTheDocument();
      expect(checkboxFor(denomination)).not.toBeChecked();
      expect(actionsButton).toHaveFocus();
    },
  supportModule = {
    clickCheckboxAndLoadBar,
    deleteDialogFromActions,
    escapeActionsMenuKeepsSelection,
    escapeClearsSelectAllHeader,
    escapeSelectionReturnsToActions,
    expectSelectionClearedFromAnchor,
    getSelectionBarControls,
    openRowActionsMenu,
    selectByMouseAndFocusBarButton,
    selectRowAndMoveCursorDown,
    tabThroughRemainingBarControls,
    tabToSelectionBarButton,
    verifyEscapeClearsSelectionKeepsCursor,
    verifyMouseSelectionEscape,
    verifyMouseSelectionShowsBar,
    verifySpaceSelectsFocusedRow,
  };

export default supportModule;
