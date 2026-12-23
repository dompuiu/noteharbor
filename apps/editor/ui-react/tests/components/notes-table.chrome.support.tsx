import { type Mock, expect, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { chooseFilterField } = filterBarModule,
  { makeCollection, makeNote } = fixturesModule,
  { getNotes, reorderNotes } = apiModule,
  THIRD_NOTE_ID = 3,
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
  collectionNotes = [
    note(1, {
      catalog_number: "Fr. 2300",
      denomination: "AAAA",
      grade: "65",
      grading_company: "PMG",
      issue_date: "1928",
      serial: "SER-1",
    }),
    note(2, {
      catalog_number: "Fr. 500",
      denomination: "BBBB",
      grade: "64",
      grading_company: "PCGS",
      issue_date: "1934",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, {
      catalog_number: "Fr. 2301",
      denomination: "CCCC",
      grade: "66",
      grading_company: "PMG",
      issue_date: "1935",
      serial: "SER-3",
    }),
  ],
  ENTER_KEY = "{Enter}",
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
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
    vi.mocked(getNotes).mockResolvedValue({ notes: collectionNotes });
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
  resetViewButton = function resetViewButton(): HTMLElement | null {
    return screen.queryByRole("button", { name: "Reset view" });
  },
  hideSerialColumn = async function hideSerialColumn(
    user: UserEvent,
  ): Promise<void> {
    await user.click(await screen.findByRole("button", { name: "Columns" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Visible columns",
    });
    await user.click(within(dialog).getByRole("checkbox", { name: "Serial" }));
    await user.keyboard("{Escape}");
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): {
    effectAllowed: string;
    getData: Mock<() => string>;
    setData: Mock;
    setDragImage: Mock;
  } {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn(),
      setDragImage: vi.fn(),
    };
  },
  rowFor = function rowFor(
    container: LockedHTMLElement,
    denomination: string,
  ): HTMLElement {
    const row = [
      ...container.querySelectorAll<HTMLElement>(
        ":scope tbody tr.table-row-link",
      ),
    ].find((candidate: LockedHTMLElement) =>
      candidate.textContent.includes(denomination),
    );

    if (!row) {
      throw new Error(`missing table row: ${denomination}`);
    }

    return row;
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (!element) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  expectDisabledDragHandles = function expectDisabledDragHandles(
    container: LockedHTMLElement,
  ): void {
    const handles = container.querySelectorAll(".drag-handle");

    expect(handles).toHaveLength(collectionNotes.length);

    for (const grip of handles) {
      expect(grip).toHaveAttribute("draggable", "false");
    }
  },
  SHORTCUT_COLUMN_COUNT = 3,
  filterTableBy = async function filterTableBy(
    user: UserEvent,
    fieldName: string,
    query: string,
  ): Promise<void> {
    await chooseFilterField(user, fieldName);
    await user.type(
      await screen.findByRole("searchbox", { name: `Filter ${fieldName}` }),
      `${query}${ENTER_KEY}`,
    );
  },
  dragRowToRow = function dragRowToRow(
    handle: LockedHTMLElement,
    targetRow: LockedHTMLElement,
  ): void {
    const dataTransfer = makeDataTransfer();

    act(() => {
      handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      targetRow.dispatchEvent(
        dragEvent("dragover", { clientY: 400, dataTransfer }),
      );
    });
    act(() => {
      targetRow.dispatchEvent(
        dragEvent("drop", { clientY: 400, dataTransfer }),
      );
    });
  },
  deferReorderSave = function deferReorderSave() {
    const pending: { resolve?: (payload: ApiTypes.NotesPayload) => void } = {};
    vi.mocked(reorderNotes).mockImplementation(async () => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        pending.resolve = resolve;
      });
      return returnValue;
    });

    return (payload: ApiTypes.NotesPayload): void => {
      if (!pending.resolve) {
        throw new Error("reorder save never started");
      }

      pending.resolve(payload);
    };
  },
  deferNotesLoad = function deferNotesLoad() {
    const pending: { resolve?: (payload: ApiTypes.NotesPayload) => void } = {};
    vi.mocked(getNotes).mockImplementation(async () => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        pending.resolve = resolve;
      });
      return returnValue;
    });

    return (payload: ApiTypes.NotesPayload): void => {
      if (!pending.resolve) {
        throw new Error("notes load never started");
      }

      pending.resolve(payload);
    };
  },
  notesTableChromeSupport = {
    SHORTCUT_COLUMN_COUNT,
    collectionNotes,
    deferNotesLoad,
    deferReorderSave,
    dragEvent,
    dragRowToRow,
    expectDisabledDragHandles,
    filterTableBy,
    hideSerialColumn,
    makeDataTransfer,
    note,
    renderTable,
    requireElement,
    resetViewButton,
    rowFor,
    setupTest,
  };

export default notesTableChromeSupport;
