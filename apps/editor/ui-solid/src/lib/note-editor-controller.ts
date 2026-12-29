/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/no-ternary, eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types -- Editor controller derives list, create slot, neighbours, and discard copy from the route. */
import type DomainTypes from "../types/domain";
import tableRouteModule, { type TableRoute } from "./table-route";

interface EditorControllerInput {
  readonly currentRoute: TableRoute;
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowRouteActive: boolean;
}

interface EditorNeighbours {
  readonly next: number | undefined;
  readonly previous: number | undefined;
}

interface EditorControllerState {
  readonly createPositionMode: "after" | "before" | "end";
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
  createSlotForSolid = function createSlotForSolid(
    listSolid: readonly DomainTypes.Note[],
    referenceIdSolid: number | undefined,
    modeSolid: "after" | "before" | "end",
  ): number {
    if (referenceIdSolid === undefined) {
      return listSolid.length;
    }
    const referenceIndexSolid = listSolid.findIndex(
      (noteSolid) => noteSolid.id === referenceIdSolid,
    );
    if (referenceIndexSolid === -1) {
      return listSolid.length;
    }
    if (modeSolid === "after") {
      return referenceIndexSolid + 1;
    }
    return referenceIndexSolid;
  },
  createPositionModeForSolid = function createPositionModeForSolid(
    createAfterIdSolid: number | undefined,
    createPositionReferenceIdSolid: number | undefined,
  ): "after" | "before" | "end" {
    if (createAfterIdSolid !== undefined) {
      return "after";
    }
    if (createPositionReferenceIdSolid !== undefined) {
      return "before";
    }
    return "end";
  },
  noteAtWrappedIndexSolid = function noteAtWrappedIndexSolid(
    listSolid: readonly DomainTypes.Note[],
    indexSolid: number,
  ): DomainTypes.Note {
    const { length } = listSolid;
    return listSolid[((indexSolid % length) + length) % length];
  },
  neighbourIdsSolid = function neighbourIdsSolid(
    listSolid: readonly DomainTypes.Note[],
    nextIndexSolid: number,
    previousIndexSolid: number,
  ): EditorNeighbours {
    return {
      next: noteAtWrappedIndexSolid(listSolid, nextIndexSolid).id,
      previous: noteAtWrappedIndexSolid(listSolid, previousIndexSolid).id,
    };
  },
  editorNeighboursSolid = function editorNeighboursSolid(
    listSolid: readonly DomainTypes.Note[],
    createSlotIndexSolid: number,
    editingIndexSolid: number,
  ): EditorNeighbours {
    if (createSlotIndexSolid >= 0) {
      if (listSolid.length === 0) {
        return { next: undefined, previous: undefined };
      }
      return neighbourIdsSolid(
        listSolid,
        createSlotIndexSolid,
        createSlotIndexSolid - 1,
      );
    }
    if (editingIndexSolid >= 0 && listSolid.length > 1) {
      return neighbourIdsSolid(
        listSolid,
        editingIndexSolid + 1,
        editingIndexSolid - 1,
      );
    }
    return { next: undefined, previous: undefined };
  },
  discardPromptTextSolid = function discardPromptTextSolid(
    isCreateSolid: boolean,
  ): {
    readonly body: string;
    readonly title: string;
  } {
    if (isCreateSolid) {
      return {
        body: "Your new note will be lost.",
        title: "Discard new note?",
      };
    }
    return {
      body: "Your changes will be lost.",
      title: "Discard changes?",
    };
  },
  existingNoteIdSolid = function existingNoteIdSolid(
    candidateIdSolid: number | undefined,
    notesSolid: readonly DomainTypes.Note[],
  ): number | undefined {
    if (
      candidateIdSolid === undefined ||
      notesSolid.every((noteSolid) => noteSolid.id !== candidateIdSolid)
    ) {
      return undefined;
    }
    return candidateIdSolid;
  },
  createReferenceIdSolid = function createReferenceIdSolid(
    isCreatingSolid: boolean,
    candidateIdSolid: number | undefined,
    notesSolid: readonly DomainTypes.Note[],
  ): number | undefined {
    if (!isCreatingSolid) {
      return undefined;
    }
    return existingNoteIdSolid(candidateIdSolid, notesSolid);
  },
  resolveCreateStateSolid = function resolveCreateStateSolid(
    isCreatingSolid: boolean,
    optionsSolid: EditorControllerInput,
  ): {
    readonly createPositionMode: "after" | "before" | "end";
    readonly createPositionReferenceId: number | undefined;
  } {
    const { currentRoute } = optionsSolid,
      createAfterIdSolid = createReferenceIdSolid(
        isCreatingSolid,
        currentRoute.afterId,
        optionsSolid.notes,
      ),
      createBeforeIdSolid = createReferenceIdSolid(
        isCreatingSolid,
        currentRoute.beforeId,
        optionsSolid.notes,
      ),
      createOverlayReferenceIdSolid = createReferenceIdSolid(
        isCreatingSolid && currentRoute.overlayCreate,
        currentRoute.noteId,
        optionsSolid.slideshowNotes,
      ),
      createPositionReferenceIdSolid =
        createAfterIdSolid ??
        createBeforeIdSolid ??
        createOverlayReferenceIdSolid;
    return {
      createPositionMode: createPositionModeForSolid(
        createAfterIdSolid,
        createPositionReferenceIdSolid,
      ),
      createPositionReferenceId: createPositionReferenceIdSolid,
    };
  },
  deriveEditorControllerStateSolid = function deriveEditorControllerStateSolid(
    optionsSolid: EditorControllerInput,
  ): EditorControllerState {
    const creatingNoteSolid = isCreateRoute(optionsSolid.currentRoute),
      editingNoteIdSolid = isEditNoteRoute(optionsSolid.currentRoute)
        ? optionsSolid.currentRoute.noteId
        : undefined,
      createStateSolid = resolveCreateStateSolid(
        creatingNoteSolid,
        optionsSolid,
      ),
      editorListSolid =
        optionsSolid.slideshowRouteActive &&
        optionsSolid.slideshowNotes.length > 0
          ? optionsSolid.slideshowNotes
          : optionsSolid.orderedNotes,
      editingNoteIndexSolid =
        editingNoteIdSolid === undefined
          ? -1
          : editorListSolid.findIndex(
              (noteSolid) => noteSolid.id === editingNoteIdSolid,
            ),
      createSlotIndexSolid = creatingNoteSolid
        ? createSlotForSolid(
            editorListSolid,
            createStateSolid.createPositionReferenceId,
            createStateSolid.createPositionMode,
          )
        : -1,
      navigationSolid = editorNeighboursSolid(
        editorListSolid,
        createSlotIndexSolid,
        editingNoteIndexSolid,
      );
    return {
      ...createStateSolid,
      createSlotIndex: createSlotIndexSolid,
      creatingNote: creatingNoteSolid,
      currentEditingNotePosition:
        editingNoteIndexSolid < 0 ? undefined : editingNoteIndexSolid + 1,
      editingNoteId: editingNoteIdSolid,
      editingNoteIndex: editingNoteIndexSolid,
      editorList: editorListSolid,
      editorOverlayOpen: editingNoteIdSolid !== undefined || creatingNoteSolid,
      nextEditingNoteId: navigationSolid.next,
      previousEditingNoteId: navigationSolid.previous,
      totalNotesInEditorList: editorListSolid.length,
    };
  },
  noteEditorControllerModuleSolid = {
    createPositionModeFor: createPositionModeForSolid,
    createSlotFor: createSlotForSolid,
    deriveEditorControllerState: deriveEditorControllerStateSolid,
    discardPromptText: discardPromptTextSolid,
    editorNeighbours: editorNeighboursSolid,
  };

export default noteEditorControllerModuleSolid;
