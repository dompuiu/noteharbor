import { MemoryRouter, Route, Routes } from "react-router-dom";
import type {
  SaveSuccessHandler,
  SaveSuccessResult,
} from "../../src/lib/note-form";
import { expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NoteEditForm from "../../src/components/note-edit-form";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import selectFieldModule from "../support/select-field";

interface NoteEditorRouteProperties {
  readonly noteId: number | string | undefined;
  readonly onSaveSuccess?: SaveSuccessHandler;
  readonly overlay?: boolean;
  readonly path: string;
  readonly selectedCollectionId: number | undefined;
}

const { getNote, getNotes, getTags, createNote, reorderNotes } = apiModule,
  { chooseSelectOption } = selectFieldModule,
  { makeNote } = fixturesModule,
  firstNotePayload = function firstNotePayload(): DomainTypes.Note {
    return makeNote({ denomination: "FIRSTNOTE", id: 1 });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: firstNotePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  requireElement = function requireElement<T extends Element>(
    value: T | null | undefined,
  ): T {
    if (!value) {
      throw new Error("Expected element to exist");
    }
    return value;
  },
  NoteEditorRouteElement = function NoteEditorRouteElement(
    properties: NoteEditorRouteProperties,
  ): JSX.Element {
    return (
      <NoteEditForm
        noteId={properties.noteId}
        onSaveSuccess={properties.onSaveSuccess}
        overlay={properties.overlay}
        selectedCollectionId={properties.selectedCollectionId}
      />
    );
  },
  NoteEditorRoute = function NoteEditorRoute(
    properties: NoteEditorRouteProperties,
  ): JSX.Element {
    return (
      <Routes>
        <Route
          element={<NoteEditorRouteElement {...properties} />}
          path={properties.path}
        />
      </Routes>
    );
  },
  renderNewNoteEditor = function renderNewNoteEditor(
    onSaveSuccess?: SaveSuccessHandler,
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/notes/new/edit"]}>
        <NoteEditorRoute
          noteId={undefined}
          onSaveSuccess={onSaveSuccess}
          path="/catalog/notes/new/edit"
          selectedCollectionId={undefined}
        />
      </MemoryRouter>,
    );
  },
  expectAddBlockedWithoutCollection =
    function expectAddBlockedWithoutCollection(): void {
      expect(screen.getByRole("combobox", { name: "Collection" })).toHaveValue(
        "",
      );
      expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Add & close" }),
      ).toBeDisabled();
      expect(
        screen.queryByRole("combobox", { name: "Position in collection" }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText(
          "Select a collection to set the note’s position and save.",
        ),
      ).toBeInTheDocument();
    },
  expectAddBlockedSkipsLoads = function expectAddBlockedSkipsLoads(): void {
    expect(getNotes).not.toHaveBeenCalled();
    expect(getTags).not.toHaveBeenCalled();
  },
  expectAddEnabledWithPosition = function expectAddEnabledWithPosition(): void {
    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Add & close" })).toBeEnabled();
  },
  chooseSecondCollectionAndPosition =
    async function chooseSecondCollectionAndPosition(
      user: UserEvent,
    ): Promise<void> {
      await chooseSelectOption(user, "Collection", "Second");
      await screen.findByRole("combobox", { name: "Position in collection" });
    },
  stubCollectionlessNoteSave = function stubCollectionlessNoteSave(
    savedNote: DomainTypes.Note,
  ): void {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [{ ...firstNotePayload(), display_order: 1, id: 8 }],
    });
    vi.mocked(createNote).mockResolvedValue({ note: savedNote });
    vi.mocked(reorderNotes).mockResolvedValue({ notes: [savedNote] });
  },
  expectCollectionlessSaveReported = function expectCollectionlessSaveReported(
    saveResult: SaveSuccessResult,
    savedNote: DomainTypes.Note,
  ): void {
    expect(saveResult.note).toBe(savedNote);
    expect(saveResult.reorderedNotes).toBeUndefined();
    expect(saveResult.collection).toMatchObject({ id: 2, name: "Second" });
    expect(saveResult.intent).toBe("return");
    expect(saveResult.message).toBe("Note added to Second.");
  },
  noteEditFormCreateModeSupport = {
    NoteEditorRoute,
    chooseSecondCollectionAndPosition,
    chooseSelectOption,
    expectAddBlockedSkipsLoads,
    expectAddBlockedWithoutCollection,
    expectAddEnabledWithPosition,
    expectCollectionlessSaveReported,
    firstNotePayload,
    renderNewNoteEditor,
    requireElement,
    setupTest,
    stubCollectionlessNoteSave,
  };

export default noteEditFormCreateModeSupport;
