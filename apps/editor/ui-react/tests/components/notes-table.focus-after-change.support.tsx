import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

var { makeCollection, makeNote, makeTag } = fixturesModule,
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

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const notesState: { database: DomainTypes.Note[] } = { database: [] },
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
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <LocationProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[
            makeCollection({ id: 1, name: "Test" }),
            makeCollection({ id: 2, name: "Archive" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  rowFor = async function rowFor(
    denomination: string,
  ): Promise<HTMLTableRowElement> {
    const cell = await screen.findByText(denomination),
      row = cell.closest("tr");
    if (!(row instanceof HTMLTableRowElement)) {
      throw new TypeError(`missing row for ${denomination}`);
    }

    return row;
  },
  railAddButton = function railAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add note" });
  },
  editorSubmitButton = function editorSubmitButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add" });
  },
  confirmDelete = async function confirmDelete(user: UserEvent): Promise<void> {
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  // The four row actions live behind one button now; open its menu and pick the
  // Item by its accessible name.
  chooseRowAction = async function chooseRowAction(
    user: UserEvent,
    noteLabel: string,
    action: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${noteLabel}` }),
    );
    await user.click(screen.getByRole("menuitem", { name: action }));
  },
  resetNotesTableMocks = function resetNotesTableMocks(): void {
    // The collection the table reads from. The CRUD mocks below mutate it so a
    // Post-save refetch (the create flow reorders the note into place) sees the
    // Same collection the table is about to show.
    notesState.database = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];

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
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...noteById(id) },
      };
      return returnValue;
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(deleteNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const deleted = noteById(id);
      notesState.database = notesState.database.filter(
        (entry) => entry.id !== id,
      );
      return { note: deleted };
    });
    vi.mocked(createNote).mockImplementation(async (payload) => {
      await Promise.resolve();
      const created = note(CREATED_NOTE_ID, payload.denomination || "NEW");
      notesState.database = [...notesState.database, created];
      return { note: created };
    });
    vi.mocked(updateNote).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const updated: DomainTypes.Note = {
        ...noteById(id),
        ...payload,
        tags: payload.tags.map((name) => makeTag({ name })),
      };
      notesState.database = notesState.database.map((entry) => {
        if (entry.id === id) {
          return updated;
        }
        return entry;
      });
      return { note: updated };
    });
    vi.mocked(reorderNotes).mockImplementation(async (order) => {
      await Promise.resolve();
      notesState.database = order.map((id) => noteById(id));
      return { notes: notesState.database.map((entry) => ({ ...entry })) };
    });
    vi.mocked(moveNote).mockImplementation(async ({ id }) => {
      await Promise.resolve();
      const returnValue = {
        note: { ...noteById(id) },
      };
      return returnValue;
    });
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
