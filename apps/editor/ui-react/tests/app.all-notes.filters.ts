import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import selectFieldModule from "./support/select-field";

interface SavedAllNotesTableState {
  readonly visibleColumnKeys: readonly string[];
}

const { HORIZONTAL_PAN_OFFSET, required } = fixturesModule,
  { catalogLinks, chooseFilterField, commitFilter } = renderSupportModule,
  { chooseSelectOption, openSelect } = selectFieldModule,
  isSavedAllNotesTableState = function isSavedAllNotesTableState(
    value: unknown,
  ): value is SavedAllNotesTableState {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "visibleColumnKeys" in value &&
      Array.isArray(value.visibleColumnKeys)
    );
  },
  readSavedAllNotesTableState =
    function readSavedAllNotesTableState(): SavedAllNotesTableState {
      const tableState: unknown = JSON.parse(
        required(localStorage.getItem("noteharbor.allNotesTableState")),
      );
      if (!isSavedAllNotesTableState(tableState)) {
        throw new TypeError("Expected a saved table state");
      }
      return tableState;
    },
  runCatalogAndAllFieldsFilters = async function runCatalogAndAllFieldsFilters(
    user: UserEvent,
  ): Promise<void> {
    await commitFilter(user, "P-22a");

    expect(catalogLinks()).toStrictEqual(["P-22a"]);

    // The all-fields scope stays one pick away and finds serials and tags.
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    await chooseFilterField(user, "All fields");
    await commitFilter(user, "SER-2", "All fields");

    expect(catalogLinks()).toStrictEqual(["Fr. 500"]);

    await commitFilter(user, "rare", "All fields");

    expect(catalogLinks()).toStrictEqual(["P-22a"]);
  },
  expectCatalogLinks = function expectCatalogLinks(
    links: readonly string[],
  ): void {
    expect(catalogLinks()).toStrictEqual(links);
  },
  expectCollectionListbox = function expectCollectionListbox(
    listbox: LockedHTMLElement,
  ): void {
    const content = within(domTypeGuards.requireHTMLElement(listbox));

    expect(
      content.getByRole("option", { name: "All collections (3)" }),
    ).toBeInTheDocument();
    expect(
      content.getByRole("option", { name: "Vault (1)" }),
    ).toBeInTheDocument();
  },
  chooseVaultOptionAndExpect = async function chooseVaultOptionAndExpect(
    user: UserEvent,
    listbox: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(listbox)).getByRole("option", {
        name: "Vault (1)",
      }),
    );

    expectCatalogLinks(["P-22a"]);

    expect(
      screen.getByText("1 of 3 notes across 2 collections"),
    ).toBeInTheDocument();
  },
  openCollectionPickerAndChooseVault =
    async function openCollectionPickerAndChooseVault(
      user: UserEvent,
    ): Promise<HTMLElement> {
      const picker = screen.getByRole("combobox", { name: "Collection" }),
        listbox = await openSelect(user, "Collection");
      expectCollectionListbox(listbox);
      await chooseVaultOptionAndExpect(user, listbox);

      return picker;
    },
  expectCombinedFilterResult = function expectCombinedFilterResult(
    picker: LockedHTMLElement,
  ): void {
    expect(catalogLinks()).toStrictEqual(["Fr. 2300", "Fr. 500", "P-22a"]);
    expect(picker).toHaveValue("All collections (3)");
  },
  combineCollectionFiltersAndClear =
    async function combineCollectionFiltersAndClear(
      user: UserEvent,
      picker: LockedHTMLElement,
    ): Promise<void> {
      await commitFilter(user, "P-22a");

      expectCatalogLinks(["P-22a"]);

      await chooseSelectOption(user, "Collection", "Serban's Notes (2)");

      expect(
        screen.getByText("No notes match these filters."),
      ).toBeInTheDocument();

      await user.click(
        screen.getAllByRole("button", { name: "Clear filters" })[0],
      );
      expectCombinedFilterResult(picker);
    },
  clickHeaderAndExpectLinks = async function clickHeaderAndExpectLinks(
    user: UserEvent,
    headerName: string,
    expectedLinks: readonly string[],
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: headerName }));

    expect(catalogLinks()).toStrictEqual(expectedLinks);
  },
  clearEmptyStateFilters = async function clearEmptyStateFilters(
    user: UserEvent,
  ): Promise<void> {
    const emptyState = required(
      screen
        .getByText("No notes match these filters.")
        .closest<HTMLElement>(".table-empty-state"),
    );
    await user.click(
      within(emptyState).getByRole("button", { name: "Clear filters" }),
    );
  },
  assertHorizontalScrollMarksScroller =
    function assertHorizontalScrollMarksScroller(
      container: LockedHTMLElement,
    ): void {
      const scroller = required(
        container.querySelector<HTMLElement>(".table-scroll-x"),
      );
      Object.defineProperty(scroller, "scrollLeft", {
        configurable: true,
        value: 40,
      });
      fireEvent.scroll(scroller);

      expect(scroller).toHaveClass("is-scrolled-x");
    },
  runFindSearchFlow = async function runFindSearchFlow(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Control>}f{/Control}");
    const input = screen.getByRole("searchbox", {
      name: "Find notes in this view",
    });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    await user.type(input, "P-22a");
    await waitFor(() => {
      expect(
        within(
          screen.getByRole("search", { name: "Find in this view" }),
        ).getByText("1 of 1"),
      ).toBeInTheDocument();
    });
    await user.type(input, "{Escape}");
  },
  expectSerialColumnHidden = function expectSerialColumnHidden(): void {
    expect(
      screen.queryByRole("columnheader", { name: "Serial" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
    expect(readSavedAllNotesTableState().visibleColumnKeys).not.toContain(
      "serial",
    );
  },
  runColumnVisibilityToggle = async function runColumnVisibilityToggle(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Columns" }));
    const dialog = await screen.findByRole("dialog", {
        name: "Visible columns",
      }),
      serialCheckbox = within(dialog).getByRole("checkbox", {
        name: "Serial",
      });

    await user.click(serialCheckbox);
    expectSerialColumnHidden();

    await user.click(serialCheckbox);
  },
  pressKeyAndExpectRowFocus = async function pressKeyAndExpectRowFocus(
    user: UserEvent,
    key: string,
    rowText: string,
  ): Promise<void> {
    await user.keyboard(key);

    expect(screen.getByText(rowText).closest("tr")).toHaveFocus();
  },
  horizontalScrollerFor = function horizontalScrollerFor(
    container: LockedHTMLElement,
  ): HTMLElement {
    const scroller = required(
      container.querySelector<HTMLElement>(".table-scroll-x"),
    );

    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 500,
      },
      scrollWidth: {
        configurable: true,
        value: 1500,
      },
    });
    return scroller;
  },
  runHorizontalPanKeys = async function runHorizontalPanKeys(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    const scroller = horizontalScrollerFor(container);

    await user.keyboard("{ArrowRight}");

    expect(scroller.scrollLeft).toBe(HORIZONTAL_PAN_OFFSET);

    await user.keyboard("{ArrowLeft}");

    expect(scroller.scrollLeft).toBe(0);
  },
  filtersSupport = {
    assertHorizontalScrollMarksScroller,
    clearEmptyStateFilters,
    clickHeaderAndExpectLinks,
    combineCollectionFiltersAndClear,
    openCollectionPickerAndChooseVault,
    pressKeyAndExpectRowFocus,
    runCatalogAndAllFieldsFilters,
    runColumnVisibilityToggle,
    runFindSearchFlow,
    runHorizontalPanKeys,
  };

export default filtersSupport;
