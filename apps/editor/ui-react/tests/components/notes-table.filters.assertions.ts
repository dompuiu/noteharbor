import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import documentPositionModule from "../support/document-position";
import { expect } from "vitest";
import setupModule from "./notes-table.filters.setup";
import supportModule from "./notes-table.filters.support";

const {
    WRAPPING_UNIT_COUNT,
    filterInput,
    filterModeButton,
    openTagSuggestions,
    requireElement,
  } = supportModule,
  { chooseField, filterChips, rectMockRef, typeFilterDraft } = setupModule,
  { hasFollowingPosition } = documentPositionModule,
  expectThreeWrappedUnits = function expectThreeWrappedUnits(
    chips: LockedHTMLElement,
  ): readonly LockedElement[] {
    const units = [...chips.querySelectorAll(".table-filter-unit")];

    expect(units).toHaveLength(WRAPPING_UNIT_COUNT);
    expect(chips.querySelector(":scope > .table-filter-or")).toBeNull();

    return units;
  },
  expectTagSuggestionsClosed = function expectTagSuggestionsClosed(): void {
    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  },
  chooseTagsFieldWithClosedSuggestions =
    async function chooseTagsFieldWithClosedSuggestions(
      user: UserEvent,
    ): Promise<HTMLElement> {
      expectTagSuggestionsClosed();
      await chooseField(user, "Tags");

      expect(filterInput("Tags")).toHaveFocus();
      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).toBeNull();
      expect(
        screen.getByRole("button", { name: "Show tag suggestions" }),
      ).toBeInTheDocument();

      const list = await openTagSuggestions(user);
      return list;
    },
  selectTagSuggestion = async function selectTagSuggestion(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await chooseField(user, "Tags");
    await user.keyboard("{ArrowDown}");
    const list = await screen.findByRole("listbox", {
      name: "Tag suggestions",
    });
    await user.click(within(list).getByRole("option", { name }));
  },
  pickTagSuggestionAfterTyping = async function pickTagSuggestionAfterTyping(
    user: UserEvent,
    query: string,
    name: string,
  ): Promise<void> {
    await chooseField(user, "Tags");
    await user.type(filterInput("Tags"), query);
    const list = await screen.findByRole("listbox", {
      name: "Tag suggestions",
    });
    await user.click(within(list).getByRole("option", { name }));
  },
  expectRefusedRangeKeepsCatalog22 =
    function expectRefusedRangeKeepsCatalog22(): void {
      expect(filterInput("Catalog")).toHaveValue("1-500");
      expect(screen.getByRole("status")).toHaveTextContent(
        "Up to 100 values per range",
      );
      expect(
        screen.getByRole("button", { name: "Edit Catalog filter 22" }),
      ).toBeInTheDocument();
    },
  commitRefusedRange = async function commitRefusedRange(
    user: UserEvent,
  ): Promise<void> {
    await typeFilterDraft(user, "Catalog", "1-500{Enter}");

    expect(screen.getByRole("status")).toBeInTheDocument();
  },
  replaceFilterDraft = async function replaceFilterDraft(
    user: UserEvent,
    value: string,
  ): Promise<void> {
    await user.clear(filterInput("Catalog"));
    await user.type(filterInput("Catalog"), value);
  },
  expectStatusAndCatalogInputCleared =
    function expectStatusAndCatalogInputCleared(): void {
      expect(screen.queryByRole("status")).toBeNull();
      expect(filterInput("Catalog")).toHaveValue("");
    },
  expectCatalogDraftFlippedToAdd =
    function expectCatalogDraftFlippedToAdd(): void {
      expect(filterInput("Catalog")).toHaveValue("23");
      expect(
        screen.queryByRole("button", { name: "Edit Catalog filter 23" }),
      ).toBeNull();
      expect(filterModeButton("Replace")).toBeInTheDocument();
      expect(screen.getByText("Commit mode: Add")).toBeInTheDocument();
    },
  expectTagListFlippedToAdd = function expectTagListFlippedToAdd(): void {
    expect(screen.queryByRole("button", { name: /^Edit Tags/ })).toBeNull();
    expect(filterModeButton("Replace")).toBeInTheDocument();
    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();
    expect(
      document.querySelector(".table-filter-mode-announcer"),
    ).toHaveAttribute("aria-live", "polite");
    expect(
      document.querySelector(".table-filter-mode-announcer"),
    ).toHaveTextContent("Commit mode: Add");
  },
  expectModeFlipKeepsCatalogDraft =
    function expectModeFlipKeepsCatalogDraft(): void {
      expect(filterInput("Catalog")).toHaveFocus();
      expect(filterInput("Catalog")).toHaveValue("23");
      expect(
        screen.queryByRole("button", { name: "Edit Catalog filter 23" }),
      ).toBeNull();
      expect(filterModeButton("Replace")).toBeInTheDocument();
    },
  expectModeControlAndInputFocus = function expectModeControlAndInputFocus(
    label: string,
  ): void {
    expect(filterModeButton(label)).toBeInTheDocument();
    expect(filterInput("Catalog")).toHaveFocus();
  },
  tabToModeControl = async function tabToModeControl(
    user: UserEvent,
    label: string,
  ): Promise<void> {
    await user.tab();

    expect(filterModeButton(label)).toHaveFocus();
  },
  expectWrappedRowShowsMoreFilters =
    function expectWrappedRowShowsMoreFilters(): void {
      const chips = filterChips();

      expect(
        within(chips).getByRole("button", { name: /more filters?$/ }),
      ).toBeInTheDocument();
      expect(
        within(chips).queryByRole("button", { name: "Edit Grade filter 66" }),
      ).toBeNull();
    },
  expectBothChipsWithoutCount = function expectBothChipsWithoutCount(): void {
    const chips = filterChips();

    expect(
      within(chips).getByRole("button", {
        name: "Edit Catalog filter Fr. 2300",
      }),
    ).toBeInTheDocument();
    expect(
      within(chips).getByRole("button", { name: "Edit Serial filter SER-1" }),
    ).toBeInTheDocument();
    expect(
      within(chips).queryByRole("button", { name: /more filter/ }),
    ).toBeNull();
  },
  shell = function shell(): HTMLElement {
    return requireElement(
      document.querySelector<HTMLElement>(".table-shell"),
      "table shell",
    );
  },
  // The chips start on the filter field's own line and take a line of their
  // Own only when that line cannot hold them. The rail's trailing cluster
  // Decides how much room is left, so both tests state its measured width.
  rectForWidth = function rectForWidth(width: number): DOMRect {
    return {
      bottom: 600,
      height: 600,
      left: 0,
      right: width,
      toJSON: (): Readonly<Record<string, never>> => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    };
  },
  mockRailWidths = function mockRailWidths(
    railWidth: number,
    actionsWidth: number,
  ): void {
    rectMockRef.current.mockImplementation(function boundingRect(
      this: LockedHTMLElement,
    ) {
      let width = railWidth;
      if (this.classList.contains("table-rail-actions")) {
        width = actionsWidth;
      }

      return rectForWidth(width);
    });
  },
  rail = function rail(): HTMLElement {
    return requireElement(
      shell().querySelector<HTMLElement>(".table-rail"),
      "table rail",
    );
  },
  expectRailControls = function expectRailControls(): void {
    expect(
      within(rail()).getByRole("searchbox", { name: "Filter Catalog" }),
    ).toBeInTheDocument();
    expect(
      within(rail()).getByRole("button", { name: "Columns" }),
    ).toBeInTheDocument();
    expect(
      within(rail()).getByRole("button", { name: "Add note" }),
    ).toBeInTheDocument();
  },
  expectChipsShareFieldLine = function expectChipsShareFieldLine(): void {
    const chips = filterChips(),
      field = requireElement(
        rail().querySelector<HTMLElement>(".table-search--scoped"),
        "filter field",
      );

    expect(hasFollowingPosition(field.compareDocumentPosition(chips))).toBe(
      true,
    );
    expect(chips.nextElementSibling).toHaveClass("table-rail-actions");
  },
  assertionsModule = {
    chooseTagsFieldWithClosedSuggestions,
    commitRefusedRange,
    expectBothChipsWithoutCount,
    expectCatalogDraftFlippedToAdd,
    expectChipsShareFieldLine,
    expectModeControlAndInputFocus,
    expectModeFlipKeepsCatalogDraft,
    expectRailControls,
    expectRefusedRangeKeepsCatalog22,
    expectStatusAndCatalogInputCleared,
    expectTagListFlippedToAdd,
    expectThreeWrappedUnits,
    expectWrappedRowShowsMoreFilters,
    mockRailWidths,
    pickTagSuggestionAfterTyping,
    rail,
    replaceFilterDraft,
    selectTagSuggestion,
    shell,
    tabToModeControl,
  };

export default assertionsModule;
