import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import columnsSupport from "./notes-table.columns.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import filterBarModule from "../support/filter-bar";

const { chooseFilterField } = filterBarModule,
  {
    ENTER_KEY,
    columnCheckbox,
    hideColumns,
    readSavedTableState,
    requireTableRow,
  } = columnsSupport,
  assertColumnsControlIdle = function assertColumnsControlIdle(
    button: LockedHTMLElement,
  ): void {
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveAttribute("aria-expanded", "false");
  },
  assertPickerVisibleColumns = function assertPickerVisibleColumns(
    dialog: LockedHTMLElement,
  ): void {
    const content = within(domTypeGuards.requireHTMLElement(dialog));

    for (const name of [
      "#",
      "Denomination",
      "Date",
      "Company",
      "Grade",
      "Serial",
      "Tags",
    ]) {
      expect(content.getByRole("checkbox", { name })).toBeChecked();
    }
  },
  assertPickerPermanentExcluded = function assertPickerPermanentExcluded(
    dialog: LockedHTMLElement,
  ): void {
    const content = within(domTypeGuards.requireHTMLElement(dialog));

    // Permanent columns are not choices at all.
    for (const name of [
      "Catalog #",
      "Front",
      "ACTIONS",
      "Select all visible rows",
    ]) {
      expect(content.queryByRole("checkbox", { name })).not.toBeInTheDocument();
    }
  },
  assertColumnsPickerContents = async function assertColumnsPickerContents(
    button: LockedHTMLElement,
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    expect(button).toHaveAttribute("aria-expanded", "true");

    assertPickerVisibleColumns(dialog);
    assertPickerPermanentExcluded(dialog);

    await user.click(domTypeGuards.requireElement(button));

    expect(
      screen.queryByRole("dialog", { name: "Visible columns" }),
    ).not.toBeInTheDocument();
    expect(button).toHaveAttribute("aria-expanded", "false");
  },
  assertPermanentColumnsRendered =
    function assertPermanentColumnsRendered(): void {
      expect(
        screen.getByRole("columnheader", { name: "Catalog #" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("columnheader", { name: "Front" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("columnheader", { name: "ACTIONS" }),
      ).toBeInTheDocument();
    },
  assertPermanentRowControlsRendered =
    function assertPermanentRowControlsRendered(): void {
      expect(
        screen.getByRole("checkbox", { name: "Select all visible rows" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Fr. 2300")).toBeInTheDocument();
    },
  assertResetKeepsColumnChoice = function assertResetKeepsColumnChoice(): void {
    expect(
      screen.queryByRole("columnheader", { name: "Serial" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /^#/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  },
  assertRowCellClasses = function assertRowCellClasses(
    container: LockedHTMLElement,
    keys: readonly string[],
  ): void {
    const cellClassOf = (cell: LockedElement): string | undefined =>
      keys.find((key) => cell.classList.contains(`table-col-${key}`));

    expect(
      [...requireTableRow(container, "thead tr", "header").children]
        .slice(0, keys.length)
        .map((child: LockedElement) => cellClassOf(child)),
    ).toStrictEqual(keys);
    expect(
      [...requireTableRow(container, "tbody tr", "body").children]
        .slice(0, keys.length)
        .map((child: LockedElement) => cellClassOf(child)),
    ).toStrictEqual(keys);
  },
  assertSerialColumnHidden = function assertSerialColumnHidden(): void {
    expect(columnCheckbox("Serial")).not.toBeChecked();
    expect(
      screen.queryByRole("columnheader", { name: "Serial" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
    expect(screen.queryByText("SER-2")).not.toBeInTheDocument();
    expect(screen.getByText("AAAA")).toBeInTheDocument();
  },
  assertSerialColumnShown =
    async function assertSerialColumnShown(): Promise<void> {
      expect(columnCheckbox("Serial")).toBeChecked();
      await expect(
        screen.findByRole("columnheader", { name: "Serial" }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("SER-1")).toBeInTheDocument();
    },
  findColumnHeader = async function findColumnHeader(
    name: string | Readonly<RegExp>,
  ): Promise<HTMLElement> {
    return screen.findByRole("columnheader", { name });
  },
  assertSortHeader = async function assertSortHeader(
    name: string | Readonly<RegExp>,
    value: string,
  ): Promise<void> {
    await expect(findColumnHeader(name)).resolves.toHaveAttribute(
      "aria-sort",
      value,
    );
  },
  filterTableBy = async function filterTableBy(
    user: UserEvent,
    fieldName: string,
    query: string,
  ): Promise<void> {
    await chooseFilterField(user, fieldName);
    await user.type(
      screen.getByRole("searchbox", { name: `Filter ${fieldName}` }),
      `${query}${ENTER_KEY}`,
    );
  },
  toggleDenominationSort = async function toggleDenominationSort(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Denomination" }));
    await user.click(screen.getByRole("button", { name: "Denomination" }));
  },
  expectTagsColumnCheckedVisible =
    async function expectTagsColumnCheckedVisible(): Promise<void> {
      expect(columnCheckbox("Tags")).toBeChecked();
      await expect(
        screen.findByRole("columnheader", { name: "Tags" }),
      ).resolves.toBeInTheDocument();
    },
  verifyColumnLockSequence = async function verifyColumnLockSequence(
    user: UserEvent,
  ): Promise<void> {
    await hideColumns(user, [
      "Denomination",
      "Date",
      "Company",
      "Grade",
      "Serial",
    ]);

    expect(columnCheckbox("Tags")).toBeDisabled();

    await user.click(columnCheckbox("Tags"));
    await expectTagsColumnCheckedVisible();

    await user.click(columnCheckbox("Denomination"));

    expect(columnCheckbox("Tags")).not.toBeDisabled();
  },
  waitForSavedSort = async function waitForSavedSort(
    collectionId: number,
  ): Promise<void> {
    await waitFor(() => {
      const savedState = readSavedTableState(collectionId);

      expect(savedState.sortKey).toBe("denomination");
      expect(savedState.sortDirection).toBe("desc");
    });
  },
  columnsAssertionsSupport = {
    assertColumnsControlIdle,
    assertColumnsPickerContents,
    assertPermanentColumnsRendered,
    assertPermanentRowControlsRendered,
    assertResetKeepsColumnChoice,
    assertRowCellClasses,
    assertSerialColumnHidden,
    assertSerialColumnShown,
    assertSortHeader,
    filterTableBy,
    findColumnHeader,
    toggleDenominationSort,
    verifyColumnLockSequence,
    waitForSavedSort,
  };

export default columnsAssertionsSupport;
