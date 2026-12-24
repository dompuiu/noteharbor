import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

var { makeCollection, makeNote, makeTag } = fixturesModule,
  { createNote, getNote, getNotes, getTags, reorderNotes, updateNote } =
    apiModule;

const NEW_NOTE_ID = 99,
  THIRD_NOTE_ID = 3,
  TAG_ID_STRIDE = 100,
  POSITION_LABELS: Record<string, string> = {
    after: "After a note...",
  },
  ADD_MODE_COUNTER_TITLE = "A new note will be inserted here",
  notesState = { notes: [] as DomainTypes.Note[] },
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  requireElement = function requireElement<T>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${what}`);
    }

    return element;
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
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("route-hash").textContent;
  },
  rowFor = async function rowFor(denomination: string): Promise<HTMLElement> {
    const cell = await screen.findByText(denomination);
    return requireElement(
      cell.closest<HTMLElement>("tr"),
      `${denomination} row`,
    );
  },
  expectCreateAfter = function expectCreateAfter(): void {
    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toHaveValue(POSITION_LABELS.after);
    expect(
      document.querySelector(".position-picker-item.is-selected"),
    ).toHaveTextContent("BBBB");
  },
  railAddButton = function railAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add note" });
  },
  slideshowAddButton = function slideshowAddButton(): HTMLElement {
    // The rail and the slideshow top bar both read "Add note"; the rail button
    // Has no title, so the slideshow's own tooltip distinguishes it.
    return screen.getByTitle(/Add note/);
  },
  openEditorOn = async function openEditorOn(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    const field = await screen.findByLabelText("Denomination");
    await waitFor(() => {
      expect(field).toHaveFocus();
    });
    return field;
  },
  openSlideshowOn = async function openSlideshowOn(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    const rowText = await screen.findByText(denomination);
    await user.click(
      requireElement(rowText.closest<HTMLElement>("tr"), `${denomination} row`),
    );
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow");
    });
  },
  seedEditorFlowNotes = function seedEditorFlowNotes(): void {
    notesState.notes = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];
  },
  stubBoundingRect = function stubBoundingRect(): void {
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
  storedNote = function storedNote(id: number): DomainTypes.Note {
    return requireElement(
      notesState.notes.find((entry) => entry.id === id),
      `note ${id}`,
    );
  },
  stubGetNotes = function stubGetNotes(): void {
    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesState.notes.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
  },
  stubGetNote = function stubGetNote(): void {
    vi.mocked(getNote).mockImplementation(async (id: number) => {
      await Promise.resolve();
      const returnValue = {
        note: storedNote(id),
      };
      return returnValue;
    });
  },
  stubCreateNote = function stubCreateNote(): void {
    vi.mocked(createNote).mockImplementation(
      async (payload: ApiTypes.NoteInput) => {
        await Promise.resolve();
        const created = note(NEW_NOTE_ID, payload.denomination || "NEW");
        notesState.notes = [...notesState.notes, created];
        return { note: created };
      },
    );
  },
  updatedNoteTags = function updatedNoteTags(
    id: number,
    names: readonly string[],
  ): ReturnType<typeof makeTag>[] {
    return names.map((name, index) =>
      makeTag({ id: id * TAG_ID_STRIDE + index, name }),
    );
  },
  buildUpdatedNote = function buildUpdatedNote(
    id: number,
    payload: ApiTypes.NoteInput,
  ): DomainTypes.Note {
    return makeNote({
      ...storedNote(id),
      catalog_number: payload.catalog_number,
      denomination: payload.denomination,
      grade: payload.grade,
      grading_company: payload.grading_company,
      issue_date: payload.issue_date,
      notes: payload.notes,
      owned: payload.owned,
      serial: payload.serial,
      tags: updatedNoteTags(id, payload.tags),
      url: payload.url,
      watermark: payload.watermark,
    });
  },
  updateStoredNote = function updateStoredNote(
    id: number,
    payload: ApiTypes.NoteInput,
  ): DomainTypes.Note {
    const updated = buildUpdatedNote(id, payload);
    notesState.notes = notesState.notes.map((entry) => {
      if (entry.id === id) {
        return updated;
      }
      return entry;
    });
    return updated;
  },
  stubUpdateNote = function stubUpdateNote(): void {
    vi.mocked(updateNote).mockImplementation(
      async (id: number, payload: ApiTypes.NoteInput) => {
        await Promise.resolve();
        const updated = updateStoredNote(id, payload);
        return { note: updated };
      },
    );
  },
  stubReorderNotes = function stubReorderNotes(): void {
    vi.mocked(reorderNotes).mockImplementation(
      async (order: readonly number[]) => {
        await Promise.resolve();
        notesState.notes = order.flatMap((id) =>
          notesState.notes.filter((entry) => entry.id === id),
        );
        return { notes: notesState.notes.map((entry) => ({ ...entry })) };
      },
    );
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    seedEditorFlowNotes();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubBoundingRect();
    stubGetNotes();
    stubGetNote();
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    stubCreateNote();
    stubUpdateNote();
    stubReorderNotes();
  },
  openChangedEditor = async function openChangedEditor(
    user: UserEvent,
    denomination = "AAAA",
  ): Promise<HTMLElement> {
    const field = await openEditorOn(user, denomination);
    await user.type(field, "!");
    return field;
  },
  openBlurredChangedEditor = async function openBlurredChangedEditor(
    user: UserEvent,
  ): Promise<void> {
    const field = await openChangedEditor(user);
    act(() => {
      field.blur();
    });
  },
  blurActiveElement = function blurActiveElement(): void {
    const active = document.activeElement;

    if (active instanceof HTMLElement) {
      active.blur();
    }
  },
  notesTableEditorFlowSupport = {
    ADD_MODE_COUNTER_TITLE,
    NEW_NOTE_ID,
    POSITION_LABELS,
    TAG_ID_STRIDE,
    THIRD_NOTE_ID,
    blurActiveElement,
    currentHash,
    expectCreateAfter,
    note,
    notesState,
    openBlurredChangedEditor,
    openChangedEditor,
    openEditorOn,
    openSlideshowOn,
    railAddButton,
    renderTable,
    requireElement,
    rowFor,
    setupTest,
    slideshowAddButton,
  };

export default notesTableEditorFlowSupport;
