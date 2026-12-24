import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import actionsModule from "./bulk-note-editing-actions";
import bulkNoteEditingMoveModule from "./use-bulk-note-editing-move";
import bulkNoteEditingPanelsModule from "./use-bulk-note-editing-panels";
import stateModule from "./bulk-note-editing-state";

interface ConfirmOptions {
  readonly body?: string;
  readonly children?: LockedReactNode;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface UseBulkNoteEditingOptions {
  readonly canMoveNotes: boolean;
  readonly clearSelection: () => void;
  readonly collectionId: number | undefined;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly onNotesRemoved?: (noteIds: readonly number[]) => void;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  readonly selectedIds: readonly number[];
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly setActionError: (message: string) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly showToast: (message: LockedReactNode) => void;
}

interface BulkMoveRequest {
  readonly noteIds: readonly number[];
}

type BulkNoteEditingState = Readonly<
  Omit<
    ReturnType<typeof stateModule.useBulkNoteEditingState>,
    | "bulkOwnershipButtonRef"
    | "bulkTagsButtonRef"
    | "moveRequest"
    | "setMoveRequest"
  >
> & {
  readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly moveRequest: BulkMoveRequest | undefined;
  readonly setMoveRequest: Dispatch<
    SetStateAction<BulkMoveRequest | undefined>
  >;
};

interface BulkEditingContext {
  readonly options: UseBulkNoteEditingOptions;
  readonly state: BulkNoteEditingState;
}

interface BulkStateResult {
  readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly moveRequest: BulkNoteEditingState["moveRequest"];
  readonly ownershipError: string;
  readonly ownershipOpen: boolean;
  readonly ownershipSaving: boolean;
  readonly setMoveRequest: BulkNoteEditingState["setMoveRequest"];
  readonly tagVocabulary: readonly string[];
  readonly tagVocabularyError: string;
  readonly tagVocabularyLoading: boolean;
  readonly tagsError: string;
  readonly tagsOpen: boolean;
  readonly tagsSaving: boolean;
}

interface BulkHandlers {
  readonly applyOwnership: (isOwned: boolean) => Promise<void>;
  readonly applyTags: (change: {
    readonly add: readonly string[];
    readonly remove: readonly string[];
  }) => Promise<void>;
  readonly closeOwnershipPanel: () => void;
  readonly closeTagsPanel: () => void;
  readonly handleClearAllTags: (tagNames: readonly string[]) => Promise<void>;
  readonly handleMoveStayed: (
    message?: LockedReactNode,
    movedIds?: readonly number[],
  ) => void;
  readonly openMoveForNote: (noteId: number) => void;
  readonly openMoveForSelection: () => void;
  readonly openOwnershipPanel: () => void;
  readonly openTagsPanel: () => void;
  readonly toggleOwnershipPanel: () => void;
  readonly toggleTagsPanel: () => void;
}

type BulkNoteEditingResult = BulkStateResult & BulkHandlers;

const { applyNoteOwnershipChange, applyNoteTagsChange, noteSuffix } =
    actionsModule,
  { useBulkNoteEditingState } = stateModule,
  openMoveDialog = function openMoveDialog(
    context: Readonly<BulkEditingContext>,
    noteIds: readonly number[],
  ): void {
    if (!context.options.canMoveNotes || noteIds.length === 0) {
      return;
    }
    context.options.setActionError("");
    context.state.setMoveRequest({ noteIds });
  },
  createOpenMoveForNote = function createOpenMoveForNote(
    context: Readonly<BulkEditingContext>,
  ): (noteId: number) => void {
    return function openMoveForNote(noteId: number): void {
      openMoveDialog(context, [noteId]);
    };
  },
  createOpenMoveForSelection = function createOpenMoveForSelection(
    context: Readonly<BulkEditingContext>,
  ): () => void {
    return function openMoveForSelection(): void {
      // The dialog moves the selection in the order the table shows it, not in
      // The order the checkboxes were ticked.
      const selected = new Set(context.options.selectedIdsRef.current);
      openMoveDialog(
        context,
        context.options.orderedNotes
          .filter((note) => selected.has(note.id))
          .map((note) => note.id),
      );
    };
  },
  tagChangeContext = function tagChangeContext(
    context: Readonly<BulkEditingContext>,
  ): Parameters<typeof applyNoteTagsChange>[1] {
    return {
      bulkTagsButtonRef: context.state.bulkTagsButtonRef,
      collectionId: context.options.collectionId,
      loadNotes: context.options.loadNotes,
      selectedNotes: context.options.selectedNotes,
      setActionError: context.options.setActionError,
      setTagsError: context.state.setTagsError,
      setTagsOpen: context.state.setTagsOpen,
      setTagsSaving: context.state.setTagsSaving,
      showToast: context.options.showToast,
      tagsSaving: context.state.tagsSaving,
    };
  },
  applyTags = async function applyTags(
    context: Readonly<BulkEditingContext>,
    change: Parameters<typeof applyNoteTagsChange>[0],
  ): Promise<void> {
    await applyNoteTagsChange(change, tagChangeContext(context));
  },
  createApplyTags = function createApplyTags(
    context: Readonly<BulkEditingContext>,
  ): BulkHandlers["applyTags"] {
    return async function applySelectedTags(change): Promise<void> {
      await applyTags(context, change);
    };
  },
  ownershipChangeContext = function ownershipChangeContext(
    context: Readonly<BulkEditingContext>,
  ): Parameters<typeof applyNoteOwnershipChange>[1] {
    return {
      bulkOwnershipButtonRef: context.state.bulkOwnershipButtonRef,
      collectionId: context.options.collectionId,
      loadNotes: context.options.loadNotes,
      ownershipSaving: context.state.ownershipSaving,
      selectedNotes: context.options.selectedNotes,
      setActionError: context.options.setActionError,
      setOwnershipError: context.state.setOwnershipError,
      setOwnershipOpen: context.state.setOwnershipOpen,
      setOwnershipSaving: context.state.setOwnershipSaving,
      showToast: context.options.showToast,
    };
  },
  applyOwnership = async function applyOwnership(
    context: Readonly<BulkEditingContext>,
    isOwned: boolean,
  ): Promise<void> {
    await applyNoteOwnershipChange(isOwned, ownershipChangeContext(context));
  },
  createApplyOwnership = function createApplyOwnership(
    context: Readonly<BulkEditingContext>,
  ): BulkHandlers["applyOwnership"] {
    return async function applySelectedOwnership(isOwned): Promise<void> {
      await applyOwnership(context, isOwned);
    };
  },
  // The dialog is modal but the selection that opened it is not frozen:
  // Abort if it changed underneath, rather than wiping Tags from rows the
  // Collector no longer has selected.
  applyConfirmedClearAllTags = async function applyConfirmedClearAllTags(
    context: Readonly<BulkEditingContext>,
    tagNames: readonly string[],
    expectedIds: string,
  ): Promise<void> {
    const confirmed = await context.options.requestConfirmation({
      body: "Every selected note loses every tag.",
      confirmLabel: "Remove all tags",
      title: `Remove all tags from ${context.options.selectedNotes.length} note${noteSuffix(context.options.selectedNotes.length)}?`,
    });
    if (
      confirmed &&
      context.options.selectedIdsRef.current.join(",") === expectedIds
    ) {
      await applyTags(context, { add: [], remove: tagNames });
    }
  },
  clearAllTags = async function clearAllTags(
    context: Readonly<BulkEditingContext>,
    tagNames: readonly string[],
  ): Promise<void> {
    if (context.state.tagsSaving || tagNames.length === 0) {
      return;
    }
    const expectedIds = context.options.selectedNotes
      .map((note) => note.id)
      .join(",");
    await applyConfirmedClearAllTags(context, tagNames, expectedIds);
  },
  createClearAllTagsHandler = function createClearAllTagsHandler(
    context: Readonly<BulkEditingContext>,
  ): BulkHandlers["handleClearAllTags"] {
    return async function handleClearAllTags(tagNames): Promise<void> {
      await clearAllTags(context, tagNames);
    };
  },
  createBulkHandlers = function createBulkHandlers(
    context: Readonly<BulkEditingContext>,
  ): BulkHandlers {
    return {
      ...bulkNoteEditingPanelsModule.createPanelHandlers(context),
      applyOwnership: createApplyOwnership(context),
      applyTags: createApplyTags(context),
      handleClearAllTags: createClearAllTagsHandler(context),
      handleMoveStayed:
        bulkNoteEditingMoveModule.createMoveStayedHandler(context),
      openMoveForNote: createOpenMoveForNote(context),
      openMoveForSelection: createOpenMoveForSelection(context),
    };
  },
  pickBulkState = function pickBulkState(
    state: BulkNoteEditingState,
  ): BulkStateResult {
    return {
      bulkOwnershipButtonRef: state.bulkOwnershipButtonRef,
      bulkTagsButtonRef: state.bulkTagsButtonRef,
      moveRequest: state.moveRequest,
      ownershipError: state.ownershipError,
      ownershipOpen: state.ownershipOpen,
      ownershipSaving: state.ownershipSaving,
      setMoveRequest: state.setMoveRequest,
      tagVocabulary: state.tagVocabulary,
      tagVocabularyError: state.tagVocabularyError,
      tagVocabularyLoading: state.tagVocabularyLoading,
      tagsError: state.tagsError,
      tagsOpen: state.tagsOpen,
      tagsSaving: state.tagsSaving,
    };
  },
  useBulkNoteEditing = function useBulkNoteEditing(
    options: UseBulkNoteEditingOptions,
  ): BulkNoteEditingResult {
    const state: BulkNoteEditingState = useBulkNoteEditingState({
        collectionId: options.collectionId,
        selectedIds: options.selectedIds,
      }),
      context = { options, state };
    return {
      ...pickBulkState(state),
      ...createBulkHandlers(context),
    };
  },
  bulkNoteEditingControlsModule = {
    useBulkNoteEditing,
  };

export default bulkNoteEditingControlsModule;
