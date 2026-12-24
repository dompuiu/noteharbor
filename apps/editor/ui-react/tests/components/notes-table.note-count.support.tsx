import { type Mock, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

var { makeCollection, makeNote } = fixturesModule,
  {
    createNote,
    deleteNote,
    getNote,
    getNotes,
    getTags,
    moveNotes,
    reorderNotes,
  } = apiModule;

const notesDatabase: { notes: DomainTypes.Note[] } = { notes: [] },
  THIRD_NOTE_ID = 3,
  INITIAL_NOTE_COUNT = 3,
  CREATED_NOTE_ID = 99,
  NOTE_COUNT_AFTER_ADD = 4,
  collections = [
    makeCollection({ id: 1, name: "Default", note_count: 3 }),
    makeCollection({ id: 2, name: "Archive", note_count: 0 }),
  ],
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  requireNotesNote = function requireNotesNote(id: number): DomainTypes.Note {
    const found = notesDatabase.notes.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  renderTable = function renderTable(): ReturnType<typeof render> & {
    readonly onNoteCountChange: Mock;
  } {
    const onNoteCountChange =
        vi.fn<(collectionId: number, count: number) => void>(),
      view = render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NotesTable
            collection={collections[0]}
            collectionId={1}
            collections={collections}
            collectionsError=""
            loadingCollections={false}
            onNoteCountChange={onNoteCountChange}
          />
        </MemoryRouter>,
      );

    return { ...view, onNoteCountChange };
  },
  openRowMenu = async function openRowMenu(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    return screen.findByRole("menu", { name: `Actions for ${denomination}` });
  },
  stubTableGeometry = function stubTableGeometry(): void {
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
  resetNotesTableTest = function resetNotesTableTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubTableGeometry();
    notesDatabase.notes = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
  },
  stubReadNotesApi = function stubReadNotesApi(): void {
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesDatabase.notes.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...requireNotesNote(id) },
      };
      return returnValue;
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  stubCreateAndDeleteNotesApi = function stubCreateAndDeleteNotesApi(): void {
    vi.mocked(createNote).mockImplementation(async (payload) => {
      await Promise.resolve();
      const created = note(CREATED_NOTE_ID, payload.denomination || "NEW");
      notesDatabase.notes = [...notesDatabase.notes, created];
      return { note: created };
    });
    vi.mocked(deleteNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const removed = requireNotesNote(id);
      notesDatabase.notes = notesDatabase.notes.filter(
        (entry) => entry.id !== id,
      );
      return { note: removed };
    });
  },
  stubMoveAndReorderNotesApi = function stubMoveAndReorderNotesApi(): void {
    vi.mocked(moveNotes).mockImplementation(async ({ ids }) => {
      await Promise.resolve();
      const moved = notesDatabase.notes.filter((entry) =>
        ids.includes(entry.id),
      );
      notesDatabase.notes = notesDatabase.notes.filter(
        (entry) => !ids.includes(entry.id),
      );
      return { notes: moved };
    });
    vi.mocked(reorderNotes).mockImplementation(async (order) => {
      await Promise.resolve();
      notesDatabase.notes = order.map((id) => requireNotesNote(id));
      return { notes: notesDatabase.notes.map((entry) => ({ ...entry })) };
    });
  },
  stubNotesApi = function stubNotesApi(): void {
    stubReadNotesApi();
    stubCreateAndDeleteNotesApi();
    stubMoveAndReorderNotesApi();
  },
  setupTest = function setupTest(): void {
    resetNotesTableTest();
    stubNotesApi();
  },
  noteCountSupport = {
    INITIAL_NOTE_COUNT,
    NOTE_COUNT_AFTER_ADD,
    openRowMenu,
    renderTable,
    setupTest,
  };

export default noteCountSupport;
