import { expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";

const { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule,
  THIRD_NOTE_ID = 3,
  THIRD_DISPLAY_ORDER = 3,
  note = function note({
    denomination,
    displayOrder,
    id,
    overrides = {},
  }: {
    readonly denomination: string;
    readonly displayOrder: number;
    readonly id: number;
    readonly overrides?: Readonly<Partial<DomainTypes.Note>>;
  }): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: displayOrder,
      id,
      ...overrides,
    });
  },
  stubScanningGeometry = function stubScanningGeometry(): void {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
  },
  thirdScanningNote = function thirdScanningNote(): DomainTypes.Note {
    return note({
      denomination: "CCCC",
      displayOrder: THIRD_DISPLAY_ORDER,
      id: 1,
      overrides: { catalog_number: "Fr. 3", serial: "SER-3" },
    });
  },
  firstScanningNote = function firstScanningNote(): DomainTypes.Note {
    return note({
      denomination: "AAAA",
      displayOrder: 1,
      id: 2,
      overrides: { catalog_number: "Fr. 1", serial: "SER-1" },
    });
  },
  secondScanningNote = function secondScanningNote(): DomainTypes.Note {
    return note({
      denomination: "BBBB",
      displayOrder: 2,
      id: THIRD_NOTE_ID,
      overrides: { catalog_number: "Fr. 2", serial: "SER-2" },
    });
  },
  stubScanningNotesApi = function stubScanningNotesApi(): void {
    // `display_order` deliberately differs from id, so sorting by `#` can only
    // Pass if the table sorts by display order rather than by id.
    vi.mocked(getNotes).mockResolvedValue({
      notes: [thirdScanningNote(), firstScanningNote(), secondScanningNote()],
    });
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.clearAllMocks();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubScanningGeometry();
    stubScanningNotesApi();
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  headerCell = function headerCell(name: string): HTMLElement {
    return screen.getByRole("columnheader", { name });
  },
  rowFor = function rowFor(denomination: string): HTMLTableRowElement {
    return requireElement(
      screen.getByText(denomination).closest<HTMLTableRowElement>("tr"),
    );
  },
  bodyDenominations = function bodyDenominations(
    container: LockedHTMLElement,
  ): readonly (string | undefined)[] {
    return within(requireElement(container.querySelector("tbody")))
      .getAllByRole("row")
      .map(
        (row: LockedHTMLElement) =>
          row.querySelector(".table-col-denomination")?.textContent,
      )
      .filter(Boolean);
  },
  renderLoadedTable = async function renderLoadedTable(): Promise<{
    container: HTMLElement;
    user: UserEvent;
  }> {
    const user = userEvent.setup(),
      { container } = renderTable();

    await screen.findByText("AAAA");

    return { container, user };
  },
  expectSortableHeader = function expectSortableHeader(
    header: LockedHTMLElement,
    isActive: boolean,
  ): void {
    expect(header.querySelector(".sort-chevron")).not.toBeNull();
    expect(
      within(domTypeGuards.requireHTMLElement(header))
        .getByRole("button")
        .classList.contains("sort-button--active"),
    ).toBe(isActive);
  },
  expectRowTranslationAlignment = function expectRowTranslationAlignment(
    denomination: string,
  ): void {
    const row = rowFor(denomination),
      orderCell = within(row).getByText("1");

    expect(orderCell).toHaveClass("align-right");
    expect(within(row).getByText("SER-1")).toHaveClass("align-left");
    expect(requireElement(row.querySelector(".table-thumb-cell"))).toHaveClass(
      "align-center",
    );
  },
  scanningSupport = {
    bodyDenominations,
    expectRowTranslationAlignment,
    expectSortableHeader,
    headerCell,
    renderLoadedTable,
    renderTable,
    requireElement,
    setupTest,
  };

export default scanningSupport;
