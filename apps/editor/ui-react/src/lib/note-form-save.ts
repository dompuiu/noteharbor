import type {
  PositionMode,
  SaveNoteDraftInput,
  SaveNoteDraftResult,
} from "./note-form-types";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import noteFormPayloadModule from "./note-form-payload";

interface PositionOrderInput {
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly savedNoteId: number;
  readonly withoutSaved: readonly number[];
}

interface OrderNotesInput {
  readonly collectionId: number;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly savedNoteId: number;
}

interface MoveCollections {
  readonly destinationCollectionId: number;
  readonly selectedCollectionId: number;
}

const { createNote, getNotes, moveNote, reorderNotes, updateNote } = apiModule,
  { buildNotePayload } = noteFormPayloadModule,
  insertSavedAt = function insertSavedAt(
    withoutSaved: readonly number[],
    savedNoteId: number,
    insertAt: number,
  ): readonly number[] {
    return [
      ...withoutSaved.slice(0, insertAt),
      savedNoteId,
      ...withoutSaved.slice(insertAt),
    ];
  },
  resolveReferenceIndex = function resolveReferenceIndex(
    positionReferenceId: number | undefined,
    withoutSaved: readonly number[],
  ): number {
    if (positionReferenceId === undefined) {
      return -1;
    }
    return withoutSaved.indexOf(positionReferenceId);
  },
  insertAfterPosition = function insertAfterPosition({
    positionMode,
    positionReferenceId,
    savedNoteId,
    withoutSaved,
  }: PositionOrderInput): readonly number[] {
    const referenceIndex = resolveReferenceIndex(
      positionReferenceId,
      withoutSaved,
    );

    if (referenceIndex === -1) {
      return insertSavedAt(withoutSaved, savedNoteId, withoutSaved.length);
    }

    if (positionMode === "before") {
      return insertSavedAt(withoutSaved, savedNoteId, referenceIndex);
    }
    return insertSavedAt(withoutSaved, savedNoteId, referenceIndex + 1);
  },
  orderedNoteIds = function orderedNoteIds({
    positionMode,
    positionReferenceId,
    savedNoteId,
    withoutSaved,
  }: PositionOrderInput): readonly number[] {
    if (positionMode === "start") {
      return [savedNoteId, ...withoutSaved];
    }
    if (positionMode === "end") {
      return [...withoutSaved, savedNoteId];
    }

    return insertAfterPosition({
      positionMode,
      positionReferenceId,
      savedNoteId,
      withoutSaved,
    });
  },
  filterOtherNoteIds = function filterOtherNoteIds(
    notes: readonly DomainTypes.Note[],
    savedNoteId: number,
  ): number[] {
    return notes
      .filter((note) => note.id !== savedNoteId)
      .map((note) => note.id);
  },
  // Re-fetch to avoid using a stale snapshot from form-open time.
  orderNotesAfterSave = async function orderNotesAfterSave({
    collectionId,
    positionMode,
    positionReferenceId,
    savedNoteId,
  }: OrderNotesInput): Promise<readonly DomainTypes.Note[] | undefined> {
    if (positionMode === "keep") {
      return undefined;
    }
    const { notes: freshNotes } = await getNotes(collectionId),
      withoutSaved = filterOtherNoteIds(freshNotes, savedNoteId),
      nextOrder = orderedNoteIds({
        positionMode,
        positionReferenceId,
        savedNoteId,
        withoutSaved,
      }),
      result = await reorderNotes(nextOrder, collectionId);
    return result.notes;
  },
  writeSavedNote = async function writeSavedNote({
    draft,
    isCreateMode,
    noteId,
    selectedCollectionId,
    targetCollectionId,
  }: {
    readonly draft: SaveNoteDraftInput["draft"];
    readonly isCreateMode: boolean;
    readonly noteId: SaveNoteDraftInput["noteId"];
    readonly selectedCollectionId: number | undefined;
    readonly targetCollectionId: number;
  }): Promise<ApiTypes.NotePayload> {
    const payload = buildNotePayload(draft);
    if (isCreateMode) {
      return createNote(payload, targetCollectionId);
    }
    return updateNote(Number(noteId), payload, selectedCollectionId);
  },
  requireMoveCollections = function requireMoveCollections(
    selectedCollectionId: number | undefined,
    destinationCollectionId: number | undefined,
  ): MoveCollections {
    if (
      selectedCollectionId === undefined ||
      destinationCollectionId === undefined
    ) {
      throw new Error("Select a collection before saving the note.");
    }
    return { destinationCollectionId, selectedCollectionId };
  },
  moveSavedNote = async function moveSavedNote(
    input: SaveNoteDraftInput,
    savedNoteId: number,
  ): Promise<SaveNoteDraftResult> {
    const { destinationCollectionId, selectedCollectionId } =
        requireMoveCollections(
          input.selectedCollectionId,
          input.destinationCollectionId,
        ),
      moved = await moveNote({
        collectionId: selectedCollectionId,
        id: savedNoteId,
        position: {
          mode: input.positionMode,
          referenceId: input.positionReferenceId,
        },
        targetCollectionId: destinationCollectionId,
      });
    return { moved: true, note: moved.note, reorderedNotes: undefined };
  },
  finishSavedNote = async function finishSavedNote(
    input: SaveNoteDraftInput,
    saved: Awaited<ReturnType<typeof writeSavedNote>>,
  ): Promise<SaveNoteDraftResult> {
    if (!input.isCreateMode && input.movingToDifferentCollection) {
      return moveSavedNote(input, saved.note.id);
    }

    const reorderedNotes = await orderNotesAfterSave({
      collectionId: input.targetCollectionId,
      positionMode: input.positionMode,
      positionReferenceId: input.positionReferenceId,
      savedNoteId: saved.note.id,
    });
    return { moved: false, note: saved.note, reorderedNotes };
  },
  // The submit path behind the editor's form. It owns every write a save makes
  // And returns what happened, so the screen can decide where to land without
  // Repeating any of it.
  saveNoteDraft = async function saveNoteDraft(
    input: SaveNoteDraftInput,
  ): Promise<SaveNoteDraftResult> {
    const saved = await writeSavedNote(input);
    return finishSavedNote(input, saved);
  },
  noteFormSaveModule = {
    orderNotesAfterSave,
    saveNoteDraft,
  };

export default noteFormSaveModule;
