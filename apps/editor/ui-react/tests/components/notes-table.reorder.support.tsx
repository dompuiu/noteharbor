import { type MockInstance, expect, vi } from "vitest";
import { act, render } from "@testing-library/react";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

const testState: {
    getBoundingClientRectSpy: MockInstance<
      typeof HTMLElement.prototype.getBoundingClientRect
    >;
  } = {
    getBoundingClientRectSpy:
      vi.fn<typeof HTMLElement.prototype.getBoundingClientRect>(),
  },
  { makeCollection, makeNote } = fixturesModule,
  { deleteNote, getNotes, reorderNotes } = apiModule,
  throwSecondSaveNotStarted = function throwSecondSaveNotStarted(): never {
    throw new Error("second save was never started");
  },
  throwSaveNotStarted = function throwSaveNotStarted(): never {
    throw new Error("save was never started");
  },
  ROW_HEIGHT = 43,
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  FIFTH_NOTE_ID = 5,
  SHELL_TOP = 100,
  SCROLLER_TOP = 148,
  TABLE_BOTTOM = 700,
  INITIAL_SCROLL_TOP = 100,
  DRAG_IMAGE_OFFSET = 24,
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  sampleNotes = function sampleNotes(): readonly DomainTypes.Note[] {
    return [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")];
  },
  sampleFiveNotes = function sampleFiveNotes(): readonly DomainTypes.Note[] {
    return [
      ...sampleNotes(),
      note(FOURTH_NOTE_ID, "DDDD"),
      note(FIFTH_NOTE_ID, "EEEE"),
    ];
  },
  stubTableGeometry = function stubTableGeometry(): void {
    testState.getBoundingClientRectSpy = vi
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
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubTableGeometry();
    vi.mocked(getNotes).mockResolvedValue({
      notes: sampleNotes(),
    });
    vi.mocked(reorderNotes).mockResolvedValue({ notes: [] });
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  requireNote = function requireNote(
    byId: Readonly<Map<number, DomainTypes.Note>>,
    id: number,
  ): DomainTypes.Note {
    const found = byId.get(id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  reorderedPayload = function reorderedPayload(
    byId: Readonly<Map<number, DomainTypes.Note>>,
    ids: readonly number[],
  ): ApiTypes.NotesPayload {
    return {
      notes: ids.map((id, index) => {
        const returnValue = {
          ...requireNote(byId, id),
          display_order: index + 1,
        };
        return returnValue;
      }),
    };
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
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
  rowsInOrder = function rowsInOrder(
    container: LockedHTMLElement,
  ): readonly HTMLTableRowElement[] {
    return [
      ...container.querySelectorAll<HTMLTableRowElement>(
        ":scope tbody tr.table-row-link",
      ),
    ];
  },
  rowFor = function rowFor(
    container: LockedHTMLElement,
    denomination: string,
  ): HTMLTableRowElement {
    const row = rowsInOrder(container).find((candidate: LockedHTMLElement) =>
      candidate.textContent.includes(denomination),
    );
    if (!row) {
      throw new Error(`Missing row for ${denomination}`);
    }
    return row;
  },
  rowDenominations = function rowDenominations(
    container: LockedHTMLElement,
  ): readonly string[] {
    return rowsInOrder(container).map(
      (row: LockedHTMLElement) => /[A-E]{4}/.exec(row.textContent)?.[0] ?? "",
    );
  },
  focusRow = function focusRow(
    container: LockedHTMLElement,
    denomination: string,
  ): HTMLTableRowElement {
    const row = rowFor(container, denomination);

    expect(row).not.toBeNull();

    act(() => {
      row.focus();
    });
    return row;
  },
  // The server echoes the reordered notes back in these tests, so the rows stay
  // Mounted and focus can follow the moved row.
  echoReorderedNotes = function echoReorderedNotes(
    notes: readonly DomainTypes.Note[],
    { failOnCall = 0 }: { readonly failOnCall?: number } = {},
  ): void {
    const byId = new Map(notes.map((item) => [item.id, item]));
    let call = 0;

    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      await Promise.resolve();
      call += 1;

      if (call === failOnCall) {
        throw new Error("Order could not be saved");
      }

      return reorderedPayload(byId, ids);
    });
  },
  renderTableWithNotes = function renderTableWithNotes({
    failOnCall = 0,
    notes = sampleNotes(),
  }: {
    readonly failOnCall?: number;
    readonly notes?: readonly DomainTypes.Note[];
  } = {}): ReturnType<typeof render> {
    vi.mocked(getNotes).mockResolvedValue({ notes });
    echoReorderedNotes(notes, { failOnCall });
    return renderTable();
  },
  reorderSupport = {
    DRAG_IMAGE_OFFSET,
    FIFTH_NOTE_ID,
    FOURTH_NOTE_ID,
    INITIAL_SCROLL_TOP,
    ROW_HEIGHT,
    SCROLLER_TOP,
    SHELL_TOP,
    TABLE_BOTTOM,
    THIRD_NOTE_ID,
    deleteNote,
    focusRow,
    getNotes,
    note,
    renderTable,
    renderTableWithNotes,
    reorderNotes,
    reorderedPayload,
    requireElement,
    rowDenominations,
    rowFor,
    rowsInOrder,
    sampleFiveNotes,
    sampleNotes,
    setupTest,
    testState,
    throwSaveNotStarted,
    throwSecondSaveNotStarted,
  };

export default reorderSupport;
