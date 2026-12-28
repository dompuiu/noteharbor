/* oxlint-disable eslint/max-lines -- Notes API module groups all note endpoints and their wire-shape adapters. */
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import pathsModule from "./api-paths";
import requestModule from "./api-request";
import textValue from "./text";

interface CollectionMeta {
  readonly index: number;
  readonly name: string;
}

interface CollectionMetaLookup {
  readonly get: (collectionId: number) => CollectionMeta | undefined;
}

interface JsonRequestInit {
  readonly body: string | undefined;
  readonly headers: { readonly "Content-Type": string };
  readonly method: string;
}

interface NoteMove {
  readonly collectionId: number;
  readonly id: number;
  readonly position?: ApiTypes.PositionInput;
  readonly targetCollectionId: number;
}

interface NotesMove {
  readonly ids: readonly number[];
  readonly position?: ApiTypes.PositionInput;
  readonly sourceCollectionId: number;
  readonly targetCollectionId: number;
}

interface TagChanges {
  readonly add: readonly string[];
  readonly collectionId: number;
  readonly noteIds: readonly number[];
  readonly remove: readonly string[];
}

const { fieldsQuery, notesBasePath } = pathsModule,
  { handleResponse, headers, request, wireNullable } = requestModule,
  serializeJsonBody = function serializeJsonBody(
    body: unknown,
  ): string | undefined {
    if (body === undefined) {
      return undefined;
    }
    return JSON.stringify(body);
  },
  requestInit = function requestInit(
    method: string | undefined,
    body: unknown,
  ): JsonRequestInit | undefined {
    if (method === undefined) {
      return undefined;
    }
    return { body: serializeJsonBody(body), headers, method };
  },
  requestJson = async function requestJson<T>(
    path: string,
    method?: string,
    body?: unknown,
  ): Promise<T> {
    const reply = await request(path, requestInit(method, body));
    return handleResponse<T>(reply);
  },
  getNotes = async function getNotes(
    collectionId?: number,
    fields?: readonly string[],
  ): Promise<ApiTypes.NotesPayload> {
    return requestJson<ApiTypes.NotesPayload>(
      `${notesBasePath(collectionId)}${fieldsQuery(fields)}`,
    );
  },
  getNote = async function getNote(
    id: number,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    return requestJson<ApiTypes.NotePayload>(
      `${notesBasePath(collectionId)}/${String(id)}`,
    );
  },
  deleteNote = async function deleteNote(
    id: number,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    return requestJson<ApiTypes.NotePayload>(
      `${notesBasePath(collectionId)}/${String(id)}`,
      "DELETE",
    );
  },
  reorderNotes = async function reorderNotes(
    ids: readonly number[],
    collectionId?: number,
  ): Promise<ApiTypes.NotesPayload> {
    return requestJson<ApiTypes.NotesPayload>(
      `${notesBasePath(collectionId)}/reorder`,
      "POST",
      { ids },
    );
  },
  moveNote = async function moveNote(
    options: Readonly<NoteMove>,
  ): Promise<ApiTypes.NotePayload> {
    const { collectionId, id, position, targetCollectionId } = options;
    return requestJson<ApiTypes.NotePayload>(
      `${notesBasePath(collectionId)}/${String(id)}/move`,
      "POST",
      {
        position_mode: position?.mode,
        position_reference_id: wireNullable(position?.referenceId),
        target_collection_id: targetCollectionId,
      },
    );
  },
  moveNotes = async function moveNotes(
    options: Readonly<NotesMove>,
  ): Promise<ApiTypes.NotesPayload> {
    const { ids, position, sourceCollectionId, targetCollectionId } = options;
    return requestJson<ApiTypes.NotesPayload>(
      `${notesBasePath(sourceCollectionId)}/move`,
      "POST",
      {
        note_ids: ids,
        position_mode: position?.mode,
        position_reference_id: wireNullable(position?.referenceId),
        target_collection_id: targetCollectionId,
      },
    );
  },
  updateNotesTags = async function updateNotesTags(
    options: Readonly<TagChanges>,
  ): Promise<ApiTypes.NotesPayload> {
    const { add, collectionId, noteIds, remove } = options;
    return requestJson<ApiTypes.NotesPayload>(
      `/api/collections/${String(collectionId)}/notes/tags`,
      "POST",
      { add, note_ids: noteIds, remove },
    );
  },
  updateNotesOwned = async function updateNotesOwned(
    collectionId: number,
    noteIds: readonly number[],
    isOwned: boolean,
  ): Promise<ApiTypes.NotesPayload> {
    return requestJson<ApiTypes.NotesPayload>(
      `/api/collections/${String(collectionId)}/notes/ownership`,
      "POST",
      { note_ids: noteIds, owned: isOwned },
    );
  },
  imageFieldNames = new Set([
    "image_front_full",
    "image_front_thumbnail",
    "image_back_full",
    "image_back_thumbnail",
  ]),
  imageDeleteFieldNames = new Set([
    "delete_image_front_full",
    "delete_image_front_thumbnail",
    "delete_image_back_full",
    "delete_image_back_thumbnail",
  ]),
  generatedThumbnailFieldNames = new Set([
    "generate_image_front_thumbnail_from_full",
    "generate_image_back_thumbnail_from_full",
  ]),
  emptyFlagValues: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  isFileValue = function isFileValue(value: unknown): value is File | Blob {
    return (
      (typeof File !== "undefined" && value instanceof File) ||
      (typeof Blob !== "undefined" && value instanceof Blob)
    );
  },
  appendImageFormValue = function appendImageFormValue(
    form: Readonly<FormData>,
    key: string,
    value: LockedFile | Readonly<Blob>,
  ): void {
    const fallbackName = `${key}.png`;
    let name = "";
    if ("name" in value && typeof value.name === "string") {
      ({ name } = value);
    }
    if (name === "") {
      form.append(key, value, fallbackName);
      return;
    }
    form.append(key, value, name);
  },
  appendFlagFormValue = function appendFlagFormValue(
    form: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    let flag = "false";
    if (value !== null && !emptyFlagValues.has(value)) {
      flag = "true";
    }
    form.append(key, flag);
  },
  appendRemainingNoteFormValue = function appendRemainingNoteFormValue(
    form: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    if (
      imageDeleteFieldNames.has(key) ||
      generatedThumbnailFieldNames.has(key)
    ) {
      appendFlagFormValue(form, key, value);
      return;
    }
    if (key === "scraped_data") {
      form.append(key, JSON.stringify(value));
      return;
    }
    form.append(key, textValue(value));
  },
  appendTagFormValues = function appendTagFormValues(
    form: Readonly<FormData>,
    tags: readonly unknown[],
  ): void {
    for (const tag of tags) {
      form.append("tags", textValue(tag));
    }
  },
  appendNonImageNoteFormValue = function appendNonImageNoteFormValue(
    form: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    if (key === "tags" && Array.isArray(value)) {
      appendTagFormValues(form, value);
      return;
    }
    appendRemainingNoteFormValue(form, key, value);
  },
  appendNoteFormValue = function appendNoteFormValue(
    form: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    if (value === null || value === undefined) {
      return;
    }
    if (imageFieldNames.has(key)) {
      if (isFileValue(value)) {
        appendImageFormValue(form, key, value);
      }
      return;
    }
    appendNonImageNoteFormValue(form, key, value);
  },
  hasFormDataFields = function hasFormDataFields(
    payload: Readonly<ApiTypes.NoteInput>,
  ): boolean {
    const hasFields =
      Object.values(payload).some((value) => isFileValue(value)) ||
      Object.keys(payload).some((key) => key.endsWith("_url"));
    return hasFields;
  },
  buildNoteForm = function buildNoteForm(
    payload: Readonly<ApiTypes.NoteInput>,
  ): FormData {
    const form = new FormData();
    for (const [key, value] of Object.entries(payload)) {
      appendNoteFormValue(form, key, value);
    }
    return form;
  },
  requestNoteWrite = async function requestNoteWrite(
    method: string,
    path: string,
    payload: ApiTypes.NoteInput,
  ): Promise<ApiTypes.NotePayload> {
    if (!hasFormDataFields(payload)) {
      return requestJson<ApiTypes.NotePayload>(path, method, payload);
    }
    const form = buildNoteForm(payload);
    return handleResponse<ApiTypes.NotePayload>(
      await request(path, { body: form, method }),
    );
  },
  createNote = async function createNote(
    payload: ApiTypes.NoteInput,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    return requestNoteWrite("POST", notesBasePath(collectionId), payload);
  },
  updateNote = async function updateNote(
    id: number,
    payload: ApiTypes.NoteInput,
    collectionId?: number,
  ): Promise<ApiTypes.NotePayload> {
    return requestNoteWrite(
      "PUT",
      `${notesBasePath(collectionId)}/${String(id)}`,
      payload,
    );
  },
  includeCollectionId = function includeCollectionId(
    fields: readonly string[] | undefined,
  ): readonly string[] | undefined {
    if (fields === undefined) {
      return undefined;
    }
    if (fields.includes("collection_id")) {
      return fields;
    }
    return [...fields, "collection_id"];
  },
  allNotesQuery = function allNotesQuery(fields?: readonly string[]): string {
    const requested = includeCollectionId(fields);
    return fieldsQuery(requested).replace("?", "&");
  },
  collectionMetaMap = function collectionMetaMap(
    collections: readonly DomainTypes.Collection[],
  ): Map<number, CollectionMeta> {
    return new Map(
      collections.map((collection, index): [number, CollectionMeta] => {
        const meta: CollectionMeta = {
          index: index + 1,
          name: collection.name,
        };
        return [collection.id, meta];
      }),
    );
  },
  annotateNote = function annotateNote(
    note: DomainTypes.Note,
    collectionMeta: Readonly<CollectionMetaLookup>,
    fallbackIndex: number,
  ): DomainTypes.Note {
    const meta = collectionMeta.get(note.collection_id) ?? {
      index: fallbackIndex,
      name: "Unknown collection",
    };
    return {
      ...note,
      collection: meta.name,
      collection_name: meta.name,
      collection_order: meta.index,
    };
  },
  isNoteList = function isNoteList(
    value: unknown,
  ): value is readonly DomainTypes.Note[] {
    return Array.isArray(value);
  },
  annotateNotes = function annotateNotes(
    collections: readonly DomainTypes.Collection[],
    notes: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] {
    const collectionMeta = collectionMetaMap(collections);
    return notes.map((note) =>
      annotateNote(note, collectionMeta, collections.length + 1),
    );
  },
  mergeAllNotes = function mergeAllNotes(
    collections: readonly DomainTypes.Collection[],
    payload: Readonly<ApiTypes.NotesPayload>,
  ): readonly DomainTypes.Note[] {
    const notes: unknown = Reflect.get(payload, "notes");
    if (!isNoteList(notes)) {
      return [];
    }
    return annotateNotes(collections, notes);
  },
  getAllNotes = async function getAllNotes(
    collections: readonly DomainTypes.Collection[],
    fields?: readonly string[],
  ): Promise<ApiTypes.NotesPayload> {
    if (collections.length === 0) {
      return { notes: [] };
    }
    const payload = await requestJson<ApiTypes.NotesPayload>(
      `/api/notes?scope=all${allNotesQuery(fields)}`,
    );
    return { notes: mergeAllNotes(collections, payload) };
  },
  getNoteSiblings = async function getNoteSiblings(
    id: number,
  ): Promise<readonly DomainTypes.Note[]> {
    const response = await request(`/api/notes/${String(id)}/siblings`),
      data = await handleResponse<ApiTypes.SiblingPayload>(response);
    return data.siblings ?? [];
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
