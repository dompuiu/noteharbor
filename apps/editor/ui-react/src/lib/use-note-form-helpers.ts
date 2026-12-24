import noteFormModule, { type TextFieldName } from "./note-form";
import type ApiTypes from "../types/api";
import apiModule from "./api";
import domTypeGuards from "./dom-guards";
import routesModule from "./routes";

type LoadedEditorData = readonly [
  ApiTypes.NotePayload | undefined,
  ApiTypes.TagsPayload,
  ApiTypes.NotesPayload,
];

interface LoadEditorDataOptions {
  readonly noteId: number | string | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly sourceCollectionSelected: boolean;
}

const { NOTE_TEXT_FIELD_NAMES, isCollectionId } = noteFormModule,
  { getNote, getNotes, getTags } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  collectionCancelHref = function collectionCancelHref(
    selectedCollectionId: number | undefined,
  ): string {
    if (isCollectionId(selectedCollectionId)) {
      return CATALOG_ROUTES.collection(selectedCollectionId);
    }
    return CATALOG_ROUTES.collections;
  },
  pastedDetailsText = function pastedDetailsText(
    details: Readonly<Record<string, string | readonly string[]>>,
    name: TextFieldName,
  ): string {
    const value = details[name];
    if (Array.isArray(value)) {
      return value.join(", ");
    }
    return String(value);
  },
  pastedTagsFrom = function pastedTagsFrom(
    details: Readonly<Record<string, string | readonly string[]>>,
  ): readonly string[] {
    const pastedTags = details.tags;
    if (Array.isArray(pastedTags)) {
      return pastedTags.filter(
        (tag: unknown): tag is string => typeof tag === "string",
      );
    }
    return [];
  },
  pastedFieldsFrom = function pastedFieldsFrom(
    details: Readonly<Record<string, string | readonly string[]>>,
  ): Record<string, string> {
    return Object.fromEntries(
      NOTE_TEXT_FIELD_NAMES.map((name) => {
        const returnValue: [string, string] = [
          name,
          pastedDetailsText(details, name),
        ];
        return returnValue;
      }),
    );
  },
  isEmptyNoteId = function isEmptyNoteId(
    noteId: number | string | undefined,
  ): boolean {
    if (noteId === undefined) {
      return true;
    }
    if (typeof noteId === "number") {
      return noteId === 0;
    }
    return noteId.length === 0;
  },
  loadTagsData = async function loadTagsData(
    selectedCollectionId: number | undefined,
    isSourceCollectionSelected: boolean,
  ): Promise<ApiTypes.TagsPayload> {
    if (isSourceCollectionSelected) {
      return getTags(selectedCollectionId);
    }
    return { tags: [] };
  },
  loadNotesData = async function loadNotesData(
    selectedCollectionId: number | undefined,
    isSourceCollectionSelected: boolean,
  ): Promise<ApiTypes.NotesPayload> {
    if (isSourceCollectionSelected) {
      return getNotes(selectedCollectionId);
    }
    return { notes: [] };
  },
  fetchEditorNote = async function fetchEditorNote(
    noteId: number | string | undefined,
    selectedCollectionId: number | undefined,
  ): Promise<ApiTypes.NotePayload | undefined> {
    if (isEmptyNoteId(noteId)) {
      return undefined;
    }
    return getNote(Number(noteId), selectedCollectionId);
  },
  baselineFor = function baselineFor(
    isLoading: boolean,
    currentSignature: string,
  ): string | undefined {
    if (isLoading) {
      return undefined;
    }
    return currentSignature;
  },
  createFormDataFromElement = function createFormDataFromElement(
    element: LockedHTMLFormElement | null,
  ): FormData | undefined {
    if (!element) {
      return undefined;
    }
    return new FormData(domTypeGuards.requireHTMLFormElement(element));
  },
  loadEditorData = async function loadEditorData({
    noteId,
    selectedCollectionId,
    sourceCollectionSelected,
  }: LoadEditorDataOptions): Promise<LoadedEditorData> {
    const tagsPromise = loadTagsData(
        selectedCollectionId,
        sourceCollectionSelected,
      ),
      notesPromise = loadNotesData(
        selectedCollectionId,
        sourceCollectionSelected,
      );
    return Promise.all([
      fetchEditorNote(noteId, selectedCollectionId),
      tagsPromise,
      notesPromise,
    ]);
  },
  noteFormHelpers = {
    baselineFor,
    collectionCancelHref,
    createFormDataFromElement,
    isEmptyNoteId,
    loadEditorData,
    pastedFieldsFrom,
    pastedTagsFrom,
  };

export default noteFormHelpers;
