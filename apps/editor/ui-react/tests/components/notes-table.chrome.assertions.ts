import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import chromeSupportModule from "./notes-table.chrome.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import filterBarModule from "../support/filter-bar";

const { filterFieldButton } = filterBarModule,
  {
    SHORTCUT_COLUMN_COUNT,
    filterTableBy,
    hideSerialColumn,
    requireElement,
    resetViewButton,
  } = chromeSupportModule,
  assertLegacyToolbarCopyGone = function assertLegacyToolbarCopyGone(): void {
    expect(
      screen.queryByText(/Drag rows from the handle/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Reordering is available only in the default/),
    ).not.toBeInTheDocument();
  },
  assertFooterSummaryChrome = function assertFooterSummaryChrome(
    container: LockedHTMLElement,
  ): void {
    const summary = screen.getByText(/^Showing /),
      shell = requireElement(
        container.querySelector<HTMLElement>(".table-shell"),
        "table shell",
      );

    expect(summary).toHaveTextContent(
      "Showing 3 of 3 notes · sorted by # ascending",
    );
    expect(summary).toHaveClass("table-footer-summary");
    expect(summary.closest(".table-footer-hint")).not.toBeNull();
    expect(shell.contains(summary)).toBe(false);
    expect(container.querySelector(".table-rail-status")).toBeNull();
  },
  assertFooterSummaryOutsideRail = function assertFooterSummaryOutsideRail(
    container: LockedHTMLElement,
  ): void {
    const summary = screen.getByText(/^Showing /),
      shell = requireElement(
        container.querySelector<HTMLElement>(".table-shell"),
        "table shell",
      ),
      hint = screen.getByText(
        /Drag the handle or press Alt\+Up\/Down to reorder/,
      );

    expect(
      requireElement(
        container.querySelector(".table-rail"),
        "table rail",
      ).contains(summary),
    ).toBe(false);
    expect(shell.contains(hint)).toBe(false);
  },
  assertResetViewPlacement = function assertResetViewPlacement(
    reset: LockedHTMLElement,
    columns: LockedHTMLElement,
  ): void {
    expect(
      reset.compareDocumentPosition(domTypeGuards.requireNode(columns)) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
    // It pairs with Columns' icon rather than reading as plain text, and the
    // Tooltip states what it leaves alone.
    expect(reset.querySelector("svg")).not.toBeNull();
    expect(reset).toHaveAttribute(
      "title",
      "Clears filters, sort and selection — keeps your columns",
    );
  },
  assertShortcutDialogContent = function assertShortcutDialogContent(
    dialog: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        "Focus the filter field",
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getAllByText(
        /Move focus between rows/,
      ).length,
    ).toBeGreaterThan(0);
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        /Pan the columns to reveal/,
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        /Move the focused row \(or selected run\)/,
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getAllByText(
        "Toggle this help",
      ).length,
    ).toBeGreaterThan(0);
  },
  assertShortcutDialogColumns = function assertShortcutDialogColumns(
    dialog: LockedHTMLElement,
  ): void {
    // The long Table and Showcase groups each hold a column of their own,
    // Instead of stacking every section on one side.
    const columns = dialog.querySelectorAll(".shortcuts-column");

    expect(columns).toHaveLength(SHORTCUT_COLUMN_COUNT);
    expect(columns[0]).toHaveTextContent("Table");
    expect(columns[1]).toHaveTextContent("Slideshow");
    expect(columns[2]).toHaveTextContent("Showcase");
  },
  chooseResetViewState = async function chooseResetViewState(
    user: UserEvent,
  ): Promise<void> {
    await filterTableBy(user, "Company", "PMG");
    await user.click(screen.getByRole("button", { name: "Denomination" }));
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
    await hideSerialColumn(user);
  },
  assertResetViewResult = function assertResetViewResult(): void {
    expect(
      screen.getByRole("searchbox", { name: "Filter Catalog" }),
    ).toHaveValue("");
    expect(filterFieldButton()).toHaveTextContent("Catalog");
    expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Denomination" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Select AAAA" }),
    ).not.toBeChecked();
  },
  assertResetViewKeepsColumns = function assertResetViewKeepsColumns(): void {
    expect(
      screen.queryByRole("region", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
    // Columns are structure, not view state: Reset view leaves them alone.
    expect(
      screen.queryByRole("columnheader", { name: "Serial" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
    expect(resetViewButton()).not.toBeInTheDocument();
  },
  assertLoadingTableChrome = function assertLoadingTableChrome(
    card: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(card)).getByRole("status"),
    ).toHaveTextContent("Loading notes…");
    expect(card.querySelector(".table-rail")).toBeNull();

    const panelHeading = requireElement(
      document.querySelector<HTMLElement>(".panel-heading"),
      "panel heading",
    );

    expect(
      within(panelHeading).getByRole("heading", {
        name: "Test",
      }),
    ).toBeInTheDocument();
    expect(document.querySelector(".table-search")).toBeNull();
    expect(document.querySelector(".table-rail-actions")).toBeNull();
  },
  assertLoadingTableFooterHidden =
    function assertLoadingTableFooterHidden(): void {
      expect(document.querySelector(".table-footer-hint")).toBeNull();
    },
  notesTableChromeAssertions = {
    assertFooterSummaryChrome,
    assertFooterSummaryOutsideRail,
    assertLegacyToolbarCopyGone,
    assertLoadingTableChrome,
    assertLoadingTableFooterHidden,
    assertResetViewKeepsColumns,
    assertResetViewPlacement,
    assertResetViewResult,
    assertShortcutDialogColumns,
    assertShortcutDialogContent,
    chooseResetViewState,
  };

export default notesTableChromeAssertions;
