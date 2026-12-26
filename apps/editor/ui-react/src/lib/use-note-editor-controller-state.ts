"use no memo";

import { type RefObject, useRef } from "react";
import tableRouteModule, { type TableRoute } from "./table-route";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
import editorControllerHelpers from "./use-note-editor-controller-helpers";

interface UseEditorStateOptions {
  readonly currentRoute: TableRoute;
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowRouteActive: boolean;
}

interface EditorControllerState {
  readonly closeEditorReference: RefObject<(() => void) | undefined>;
  readonly createPositionMode: "before" | "end" | "after";
  readonly createPositionReferenceId: number | undefined;
  readonly createSlotIndex: number;
  readonly creatingNote: boolean;
  readonly currentEditingNotePosition: number | undefined;
  readonly editingNoteId: number | undefined;
  readonly editorDirtyReference: RefObject<boolean>;
  readonly editorImagePreviewOpenReference: RefObject<boolean>;
  readonly editorList: readonly DomainTypes.Note[];
  readonly editorOverlayOpen: boolean;
  readonly editingNoteIndex: number;
  readonly nextEditingNoteId: number | undefined;
  readonly previousEditingNoteId: number | undefined;
  readonly totalNotesInEditorList: number;
}

interface CreatePositionState {
  readonly createPositionMode: "before" | "end" | "after";
  readonly createPositionReferenceId: number | undefined;
}

interface EditorListState {
  readonly createSlotIndex: number;
  readonly editingNoteIndex: number;
  readonly editorList: readonly DomainTypes.Note[];
  readonly totalNotesInEditorList: number;
}

interface EditorNavigationState {
  readonly currentEditingNotePosition: number | undefined;
  readonly nextEditingNoteId: number | undefined;
  readonly previousEditingNoteId: number | undefined;
}

interface EditorControllerDerived {
  readonly createPositionMode: "before" | "end" | "after";
  readonly createPositionReferenceId: number | undefined;
  readonly createSlotIndex: number;
  readonly creatingNote: boolean;
  readonly currentEditingNotePosition: number | undefined;
  readonly editingNoteId: number | undefined;
  readonly editingNoteIndex: number;
  readonly editorList: readonly DomainTypes.Note[];
  readonly editorOverlayOpen: boolean;
  readonly nextEditingNoteId: number | undefined;
  readonly previousEditingNoteId: number | undefined;
  readonly totalNotesInEditorList: number;
}

const { isCreateRoute, isEditNoteRoute } = tableRouteModule,
  { createPositionModeFor, createSlotFor, editorNeighbours } =
    editorControllerHelpers,
  resolveEditingNoteId = function resolveEditingNoteId(
    currentRoute: TableRoute,
  ): number | undefined {
    return chooseLazy(
      isEditNoteRoute(currentRoute),
      () => currentRoute.noteId,
      (): undefined => undefined,
    );
  },
  existingNoteId = function existingNoteId(
    candidateId: number | undefined,
    notes: readonly DomainTypes.Note[],
  ): number | undefined {
    if (
      candidateId === undefined ||
      notes.every((note) => note.id !== candidateId)
    ) {
      return undefined;
    }
    return candidateId;
  },
  createReferenceId = function createReferenceId(
    isCreating: boolean,
    candidateId: number | undefined,
    notes: readonly DomainTypes.Note[],
  ): number | undefined {
    if (!isCreating) {
      return undefined;
    }
    return existingNoteId(candidateId, notes);
  },
  resolveCreateReferenceIds = function resolveCreateReferenceIds(
    isCreating: boolean,
    options: UseEditorStateOptions,
  ): readonly [number | undefined, number | undefined, number | undefined] {
    const { currentRoute } = options;
    return [
      createReferenceId(isCreating, currentRoute.afterId, options.notes),
      createReferenceId(isCreating, currentRoute.beforeId, options.notes),
      createReferenceId(
        isCreating && currentRoute.overlayCreate,
        currentRoute.noteId,
        options.slideshowNotes,
      ),
    ];
  },
  resolveCreatePositionState = function resolveCreatePositionState(
    isCreating: boolean,
    options: UseEditorStateOptions,
  ): CreatePositionState {
    const [createAfterId, createBeforeId, createOverlayReferenceId] =
        resolveCreateReferenceIds(isCreating, options),
      createPositionReferenceId =
        createAfterId ?? createBeforeId ?? createOverlayReferenceId;

    return {
      createPositionMode: createPositionModeFor(
        createAfterId,
        createPositionReferenceId,
      ),
      createPositionReferenceId,
    };
  },
  resolveEditorList = function resolveEditorList(
    options: UseEditorStateOptions,
  ): readonly DomainTypes.Note[] {
    if (options.slideshowRouteActive && options.slideshowNotes.length > 0) {
      return options.slideshowNotes;
    }
    return options.orderedNotes;
  },
  resolveEditingNoteIndex = function resolveEditingNoteIndex(
    editorList: readonly DomainTypes.Note[],
    editingNoteId: number | undefined,
  ): number {
    if (editingNoteId === undefined) {
      return -1;
    }
    return editorList.findIndex((note) => note.id === editingNoteId);
  },
  resolveCreateSlotIndex = function resolveCreateSlotIndex(
    isCreating: boolean,
    editorList: readonly DomainTypes.Note[],
    createState: CreatePositionState,
  ): number {
    if (!isCreating) {
      return -1;
    }
    return createSlotFor(
      editorList,
      createState.createPositionReferenceId,
      createState.createPositionMode,
    );
  },
  resolveEditorListState = function resolveEditorListState(
    options: UseEditorStateOptions,
    editingNoteId: number | undefined,
    createState: CreatePositionState,
  ): EditorListState {
    const editorList = resolveEditorList(options),
      editingNoteIndex = resolveEditingNoteIndex(editorList, editingNoteId),
      createSlotIndex = resolveCreateSlotIndex(
        isCreateRoute(options.currentRoute),
        editorList,
        createState,
      );

    return {
      createSlotIndex,
      editingNoteIndex,
      editorList,
      totalNotesInEditorList: editorList.length,
    };
  },
  currentPositionFor = function currentPositionFor(
    editingNoteIndex: number,
  ): number | undefined {
    if (editingNoteIndex < 0) {
      return undefined;
    }
    return editingNoteIndex + 1;
  },
  resolveEditorNavigationState = function resolveEditorNavigationState(
    state: EditorListState,
  ): EditorNavigationState {
    const navigation = editorNeighbours(
      state.editorList,
      state.createSlotIndex,
      state.editingNoteIndex,
    );

    return {
      currentEditingNotePosition: currentPositionFor(state.editingNoteIndex),
      nextEditingNoteId: navigation.next,
      previousEditingNoteId: navigation.previous,
    };
  },
  deriveEditorControllerState = function deriveEditorControllerState(
    options: UseEditorStateOptions,
  ): EditorControllerDerived {
    const creatingNote = isCreateRoute(options.currentRoute),
      editingNoteId = resolveEditingNoteId(options.currentRoute),
      createState = resolveCreatePositionState(creatingNote, options),
      listState = resolveEditorListState(options, editingNoteId, createState);

    return {
      ...createState,
      ...listState,
      ...resolveEditorNavigationState(listState),
      creatingNote,
      editingNoteId,
      editorOverlayOpen: editingNoteId !== undefined || creatingNote,
    };
  },
  useEditorState = function useEditorState(
    options: UseEditorStateOptions,
  ): EditorControllerState {
    const derived = deriveEditorControllerState(options),
      editorDirtyReference = useRef<boolean>(false),
      // Whether the Note editor's Image popover is the layer holding Escape.
      editorImagePreviewOpenReference = useRef<boolean>(false),
      closeEditorReference = useRef<(() => void) | undefined>(undefined);

    return {
      ...derived,
      closeEditorReference,
      editorDirtyReference,
      editorImagePreviewOpenReference,
    };
  },
  editorControllerStateModule = {
    useEditorState,
  };

export default editorControllerStateModule;
