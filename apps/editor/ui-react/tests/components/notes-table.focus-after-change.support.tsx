import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import focusUi from "./notes-table.focus-after-change.ui";

var { makeNote, makeTag } = fixturesModule,
  {
    createNote,
    deleteNote,
    getNote,
    getNotes,
    getTags,
    moveNote,
    reorderNotes,
    updateNote,
  } = apiModule;

const {
    chooseRowAction,
    confirmDelete,
    editorSubmitButton,
    railAddButton,
    renderTable,
    rowFor,
  } = focusUi,
  notesState: { database: DomainTypes.Note[] } = { database: [] },
  THIRD_NOTE_ID = 3,
  CREATED_NOTE_ID = 99,
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
    });
  },
  noteById = function noteById(id: number): DomainTypes.Note {
    const found = notesState.database.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`missing note ${id}`);
    }

    return found;
  },
  seedNotesDatabase = function seedNotesDatabase(): void {
    // The collection the table reads from. The CRUD mocks below mutate it so a
    // Post-save refetch (the create flow reorders the note into place) sees the
    // Same collection the table is about to show.
    notesState.database = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
  },
  stubGetNotes = function stubGetNotes(): void {
    vi.mocked(getNotes).mockImplementation(async (collectionId) => {
      await Promise.resolve();
      let notesValue: DomainTypes.Note[] = [];
      if (collectionId === 2) {
        notesValue = [];
      } else {
        notesValue = notesState.database.map((entry) => ({ ...entry }));
      }
      return {
        // The destination collection (2) is empty, so the move form does not
        // Demand a reference note to position against.
        notes: notesValue,
      };
    });
  },
  stubGetNote = function stubGetNote(): void {
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...noteById(id) },
      };
      return returnValue;
    });
  },
  stubDeleteNote = function stubDeleteNote(): void {
    vi.mocked(deleteNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const deleted = noteById(id);
      notesState.database = notesState.database.filter(
        (entry) => entry.id !== id,
      );
      return { note: deleted };
    });
  },
  stubCreateNote = function stubCreateNote(): void {
    vi.mocked(createNote).mockImplementation(async (payload) => {
      await Promise.resolve();
      const created = note(CREATED_NOTE_ID, payload.denomination || "NEW");
      notesState.database = [...notesState.database, created];
      return { note: created };
    });
  },
  updatedNoteFor = function updatedNoteFor(
    id: number,
    payload: Parameters<typeof updateNote>[1],
  ): DomainTypes.Note {
    const updated: DomainTypes.Note = {
      ...noteById(id),
      ...payload,
      tags: payload.tags.map((name) => makeTag({ name })),
    };
    return updated;
  },
  updateStoredNote = function updateStoredNote(
    id: number,
    payload: Parameters<typeof updateNote>[1],
  ): DomainTypes.Note {
    const updated = updatedNoteFor(id, payload);
    notesState.database = notesState.database.map((entry) => {
      if (entry.id === id) {
        return updated;
      }
      return entry;
    });
    return updated;
  },
  stubUpdateNote = function stubUpdateNote(): void {
    vi.mocked(updateNote).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const updated = updateStoredNote(id, payload);
      return { note: updated };
    });
  },
  stubReorderNotes = function stubReorderNotes(): void {
    vi.mocked(reorderNotes).mockImplementation(async (order) => {
      await Promise.resolve();
      notesState.database = order.map((id) => noteById(id));
      return { notes: notesState.database.map((entry) => ({ ...entry })) };
    });
  },
  stubMoveNote = function stubMoveNote(): void {
    vi.mocked(moveNote).mockImplementation(async ({ id }) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...noteById(id) },
      };
      return returnValue;
    });
  },
  resetNotesTableMocks = function resetNotesTableMocks(): void {
    seedNotesDatabase();
    stubGetNotes();
    stubGetNote();
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    stubDeleteNote();
    stubCreateNote();
    stubUpdateNote();
    stubReorderNotes();
    stubMoveNote();
  },
  openTable = async function openTable(): Promise<UserEvent> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");
    return user;
  },
  openTableWithContainer = async function openTableWithContainer(): Promise<{
    container: HTMLElement;
    user: UserEvent;
  }> {
    const user = userEvent.setup(),
      { container } = renderTable();
    await screen.findByText("AAAA");
    return { container, user };
  },
  waitForTextRemoved = async function waitForTextRemoved(
    text: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(screen.queryByText(text)).not.toBeInTheDocument();
    });
  },
  deleteRowAndWaitGone = async function deleteRowAndWaitGone(
    user: UserEvent,
    noteLabel: string,
  ): Promise<void> {
    await chooseRowAction(user, noteLabel, "Delete");
    await confirmDelete(user);
    await waitForTextRemoved(noteLabel);
  },
  expectFocusedRow = async function expectFocusedRow(
    denomination: string,
  ): Promise<void> {
    const row = await rowFor(denomination);
    await waitFor(() => {
      expect(row).toHaveFocus();
    });
  },
  expectFocusedActiveRow = async function expectFocusedActiveRow(
    denomination: string,
  ): Promise<void> {
    const row = await rowFor(denomination);
    await waitFor(() => {
      expect(row).toHaveFocus();
    });

    expect(row).toHaveClass("table-row-link--active");
  },
  selectTwoRowsForBulkDelete = async function selectTwoRowsForBulkDelete(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
    await user.click(screen.getByRole("checkbox", { name: "Select BBBB" }));
    const bar = screen.getByRole("region", { name: "Selection actions" });
    await user.click(within(bar).getByRole("button", { name: "Delete" }));
    await confirmDelete(user);
  },
  saveNewNote = async function saveNewNote(user: UserEvent): Promise<void> {
    await user.click(railAddButton());
    await waitFor(() => {
      expect(editorSubmitButton()).not.toBeNull();
    });
    await user.click(screen.getByRole("button", { name: "Add & close" }));
  },
  focusTableRow = async function focusTableRow(
    denomination: string,
  ): Promise<HTMLTableRowElement> {
    const row = await rowFor(denomination);
    act(() => {
      row.focus();
    });
    return row;
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    resetNotesTableMocks();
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
  },
  notesTableFocusSupport = {
    chooseRowAction,
    confirmDelete,
    deleteRowAndWaitGone,
    editorSubmitButton,
    expectFocusedActiveRow,
    expectFocusedRow,
    focusTableRow,
    note,
    notesState,
    openTable,
    openTableWithContainer,
    railAddButton,
    renderTable,
    resetNotesTableMocks,
    rowFor,
    saveNewNote,
    selectTwoRowsForBulkDelete,
    setupTest,
    waitForTextRemoved,
  };

export default notesTableFocusSupport;
