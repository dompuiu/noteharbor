import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import formModule from "./api-form";
import pathsModule from "./api-paths";
import requestModule from "./api-request";

interface MoveNoteOptions {
  readonly collectionId: number;
  readonly id: number;
  readonly position?: ApiTypes.PositionInput;
  readonly targetCollectionId: number;
}

interface MoveNotesOptions {
  readonly ids: readonly number[];
  readonly position?: ApiTypes.PositionInput;
  readonly sourceCollectionId: number;
  readonly targetCollectionId: number;
}

interface UpdateNotesTagsOptions {
  readonly add: readonly string[];
  readonly collectionId: number;
  readonly noteIds: readonly number[];
  readonly remove: readonly string[];
}

const { buildNoteRequestOptions } = formModule,
  { fieldsQuery, notesBasePath } = pathsModule,
  { handleResponse, headers, request, wireNullable } = requestModule,
  getNotes = async function getNotes(
    collectionId?: number,
    fields?: readonly string[],
  ): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `${notesBasePath(collectionId)}${fieldsQuery(fields)}`,
    );
    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  readNotesValue = function readNotesValue(
    notes: readonly DomainTypes.Note[] | undefined,
  ): readonly DomainTypes.Note[] {
    return notes ?? [];
  },
  resolveNoteCollectionId = function resolveNoteCollectionId(
    collectionId: number | undefined,
    fallback: number,
  ): number {
    return collectionId ?? fallback;
  },
  // The All notes screen's single data seam. There is no cross-collection server
  // Endpoint yet, so this fans out one request per collection and flattens the
  // Results in sidebar order. Each note carries the collection it came from, so
  // The screen never has to join the two lists itself. `fields` narrows every
  // Per-collection request (see `allNotesListFields`). A future
  // `GET /api/notes?scope=all` replaces only this function.
  allNotesCollectionNote = function allNotesCollectionNote(
    note: DomainTypes.Note,
    collection: DomainTypes.Collection,
    index: number,
  ): DomainTypes.Note {
    const returnValue = {
      ...note,
      collection: collection.name,
      collection_id: resolveNoteCollectionId(note.collection_id, collection.id),
      collection_name: collection.name,
      collection_order: index + 1,
    };
    return returnValue;
  },
  getAllNotes = async function getAllNotes(
    collections: readonly DomainTypes.Collection[],
    fields?: readonly string[],
  ): Promise<ApiTypes.NotesPayload> {
    const perCollection = await Promise.all(
      collections.map(async (collection, index) => {
        const payload = await getNotes(collection.id, fields);

        return readNotesValue(payload.notes).map((note) =>
          allNotesCollectionNote(note, collection, index),
        );
      }),
    );

    return { notes: perCollection.flat() };
  },
  reorderNotes = async function reorderNotes(
    ids: readonly number[],
    collectionId?: number,
  ): Promise<ApiTypes.NotesPayload> {
    const response = await request(`${notesBasePath(collectionId)}/reorder`, {
      body: JSON.stringify({ ids }),
      headers,
      method: "POST",
    });

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  getNote = async function getNote(
    id: number,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(`${notesBasePath(collectionId)}/${id}`);
    return handleResponse<ApiTypes.NotePayload>(response);
  },
  // The Compare tray's fresh sibling list. The server owns the key; the client
  // Never re-derives sibling identity.
  getNoteSiblings = async function getNoteSiblings(
    id: number,
  ): Promise<readonly DomainTypes.Note[]> {
    const response = await request(`/api/notes/${id}/siblings`),
      data = await handleResponse<ApiTypes.SiblingPayload>(response);
    return data.siblings ?? [];
  },
  createNote = async function createNote(
    payload: ApiTypes.NoteInput,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(
      notesBasePath(collectionId),
      buildNoteRequestOptions("POST", payload),
    );

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  updateNote = async function updateNote(
    id: number,
    payload: ApiTypes.NoteInput,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(
      `${notesBasePath(collectionId)}/${id}`,
      buildNoteRequestOptions("PUT", payload),
    );

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  deleteNote = async function deleteNote(
    id: number,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    const response = await request(`${notesBasePath(collectionId)}/${id}`, {
      method: "DELETE",
    });

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  moveTargetBody = function moveTargetBody(
    position: ApiTypes.PositionInput | undefined,
    targetCollectionId: number,
  ): string {
    const returnValue = JSON.stringify({
      position_mode: position?.mode,
      position_reference_id: wireNullable(position?.referenceId),
      target_collection_id: targetCollectionId,
    });
    return returnValue;
  },
  moveNotesBody = function moveNotesBody(
    ids: readonly number[],
    position: ApiTypes.PositionInput | undefined,
    targetCollectionId: number,
  ): string {
    const returnValue = JSON.stringify({
      note_ids: ids,
      position_mode: position?.mode,
      position_reference_id: wireNullable(position?.referenceId),
      target_collection_id: targetCollectionId,
    });
    return returnValue;
  },
  moveNote = async function moveNote({
    collectionId,
    id,
    position,
    targetCollectionId,
  }: MoveNoteOptions): Promise<ApiTypes.NotePayload> {
    const response = await request(
      `${notesBasePath(collectionId)}/${id}/move`,
      {
        body: moveTargetBody(position, targetCollectionId),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotePayload>(response);
  },
  moveNotes = async function moveNotes({
    ids,
    position,
    sourceCollectionId,
    targetCollectionId,
  }: MoveNotesOptions): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `${notesBasePath(sourceCollectionId)}/move`,
      {
        body: moveNotesBody(ids, position, targetCollectionId),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  notesTagsBody = function notesTagsBody(
    add: readonly string[],
    noteIds: readonly number[],
    remove: readonly string[],
  ): string {
    const returnValue = JSON.stringify({
      add,
      note_ids: noteIds,
      remove,
    });
    return returnValue;
  },
  updateNotesTags = async function updateNotesTags({
    add,
    collectionId,
    noteIds,
    remove,
  }: UpdateNotesTagsOptions): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `/api/collections/${collectionId}/notes/tags`,
      {
        body: notesTagsBody(add, noteIds, remove),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  updateNotesOwned = async function updateNotesOwned(
    collectionId: number,
    noteIds: readonly number[],
    isOwned: boolean,
  ): Promise<ApiTypes.NotesPayload> {
    const response = await request(
      `/api/collections/${collectionId}/notes/ownership`,
      {
        body: JSON.stringify({
          note_ids: noteIds,
          owned: isOwned,
        }),
        headers,
        method: "POST",
      },
    );

    return handleResponse<ApiTypes.NotesPayload>(response);
  },
  apiNotesModule = {
    createNote,
    deleteNote,
    getAllNotes,
    getNote,
    getNoteSiblings,
    getNotes,
    moveNote,
    moveNotes,
    reorderNotes,
    updateNote,
    updateNotesOwned,
    updateNotesTags,
  };

export default apiNotesModule;
