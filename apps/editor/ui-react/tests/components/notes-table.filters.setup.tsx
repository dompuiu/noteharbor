import { type MockInstance, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import supportModule from "./notes-table.filters.support";

interface SavedTableState {
  readonly sortKey: string;
  readonly sortDirection: string;
  readonly visibleColumnKeys: readonly string[];
}

const { THIRD_NOTE_ID, filterInput, latchAdd, requireElement } = supportModule,
  { chooseFilterField, filterFieldButton } = filterBarModule,
  { makeCollection, makeNote, makeTag } = fixturesModule,
  { getNotes } = apiModule,
  rectMockReference: { current: MockInstance<() => DOMRect> } = {
    current: vi.fn<() => DOMRect>(),
  },
  isSavedTableState = function isSavedTableState(
    value: unknown,
  ): value is SavedTableState {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "sortDirection" in value &&
      typeof value.sortDirection === "string" &&
      "sortKey" in value &&
      typeof value.sortKey === "string" &&
      "visibleColumnKeys" in value &&
      Array.isArray(value.visibleColumnKeys)
    );
  },
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      ...overrides,
    });
  },
  filterChips = function filterChips(): HTMLElement {
    return requireElement(
      document.querySelector<HTMLElement>(".table-filter-chips"),
      "filter chips",
    );
  },
  readSavedTableState = function readSavedTableState(
    collectionId: number,
  ): SavedTableState {
    const raw = localStorage.getItem(
      `noteharbor.notesTableState.${collectionId}`,
    );

    if (raw === null) {
      throw new Error("missing saved table state");
    }

    {
      const parsed: unknown = JSON.parse(raw);
      if (!isSavedTableState(parsed)) {
        throw new TypeError("invalid saved table state");
      }
      return parsed;
    }
  },
  renderTable = function renderTable(hash = ""): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[`/catalog/collections/1/view${hash}`]}>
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
  chooseField = async function chooseField(
    user: UserEvent,
    label: string,
  ): Promise<void> {
    await chooseFilterField(user, label);
  },
  // Choose the field, type the value and commit it with Enter.
  commitChip = async function commitChip(
    user: UserEvent,
    label: string,
    value: string,
  ): Promise<void> {
    await chooseField(user, label);
    await user.type(filterInput(label), String.raw`${value}{Enter}`);
  },
  setupFiltersTable = async function setupFiltersTable(): Promise<UserEvent> {
    renderTable();
    const user = userEvent.setup();
    await screen.findByText("AAAA");
    return user;
  },
  typeFilterDraft = async function typeFilterDraft(
    user: UserEvent,
    label: string,
    value: string,
  ): Promise<void> {
    await chooseField(user, label);
    await user.type(filterInput(label), value);
  },
  commitAddChip = async function commitAddChip(
    user: UserEvent,
    label: string,
    value: string,
  ): Promise<void> {
    await latchAdd(user);
    await commitChip(user, label, value);
  },
  openFilterFieldMenu = async function openFilterFieldMenu(
    user: UserEvent,
  ): Promise<{
    checked: HTMLElement;
    checkedIndex: number;
    choices: HTMLElement[];
  }> {
    await user.click(filterFieldButton());
    const menu = screen.getByRole("menu", { name: "Filter field" }),
      choices = within(menu).getAllByRole("menuitemradio"),
      checked = requireElement(
        choices.find(
          (choice: LockedHTMLElement) =>
            choice.getAttribute("aria-checked") === "true",
        ),
        "checked field choice",
      );
    return { checked, checkedIndex: choices.indexOf(checked), choices };
  },
  collectionNotes = [
    note(1, {
      catalog_number: "Fr. 2300",
      denomination: "AAAA",
      grading_company: "PMG",
      serial: "SER-1",
    }),
    note(2, {
      catalog_number: "Fr. 500",
      denomination: "BBBB",
      grading_company: "PCGS",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, {
      catalog_number: "Fr. 2300",
      denomination: "CCCC",
      grading_company: "PMG",
      serial: "SER-3",
    }),
  ],
  stubBoundingRect = function stubBoundingRect(): void {
    rectMockReference.current = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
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
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    // The table reads a cold-open slideshow route from the real hash, not the
    // MemoryRouter's entry, so each test starts without one.
    history.replaceState(undefined, "", "/");
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubBoundingRect();
    vi.mocked(getNotes).mockResolvedValue({ notes: collectionNotes });
  },
  tagNotes = [
    note(1, { denomination: "AAAA", tags: [makeTag({ name: "2 digits" })] }),
    note(2, { denomination: "BBBB", tags: [makeTag({ name: "BNR: 298b" })] }),
    note(THIRD_NOTE_ID, { denomination: "CCCC" }),
  ],
  setupModule = {
    chooseField,
    collectionNotes,
    commitAddChip,
    commitChip,
    filterChips,
    getNotes,
    makeTag,
    note,
    openFilterFieldMenu,
    readSavedTableState,
    rectMockRef: rectMockReference,
    renderTable,
    setupFiltersTable,
    setupTest,
    tagNotes,
    typeFilterDraft,
  };

export default setupModule;
