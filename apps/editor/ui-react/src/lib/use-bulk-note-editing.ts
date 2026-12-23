import type { Dispatch, RefObject, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import actionsModule from "./bulk-note-editing-actions";
import noteRowsModule from "./note-rows";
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

const { applyNoteOwnershipChange, applyNoteTagsChange, noteSuffix } =
    actionsModule,
  { dropNotesAndRenumber } = noteRowsModule,
  { useBulkNoteEditingState } = stateModule,
  EMPTY_TOAST_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  useBulkNoteEditing = function useBulkNoteEditing({
    canMoveNotes,
    clearSelection,
    collectionId,
    loadNotes,
    onNotesRemoved,
    orderedNotes,
    requestConfirmation,
    selectedIds,
    selectedIdsRef,
    selectedNotes,
    setActionError,
    setNotes,
    showToast,
  }: UseBulkNoteEditingOptions): {
    applyOwnership: (isOwned: boolean) => Promise<void>;
    applyTags: (change: {
      readonly add: readonly string[];
      readonly remove: readonly string[];
    }) => Promise<void>;
    bulkOwnershipButtonRef: RefObject<HTMLButtonElement | null>;
    bulkTagsButtonRef: RefObject<HTMLButtonElement | null>;
    closeOwnershipPanel: () => void;
    closeTagsPanel: () => void;
    handleClearAllTags: (tagNames: readonly string[]) => Promise<void>;
    handleMoveStayed: (
      message?: LockedReactNode,
      movedIds?: readonly number[],
    ) => void;
    moveRequest: { noteIds: readonly number[] } | undefined;
    openMoveForNote: (noteId: number) => void;
    openMoveForSelection: () => void;
    openOwnershipPanel: () => void;
    openTagsPanel: () => void;
    ownershipError: string;
    ownershipOpen: boolean;
    ownershipSaving: boolean;
    setMoveRequest: Dispatch<
      SetStateAction<{ noteIds: readonly number[] } | undefined>
    >;
    tagVocabulary: readonly string[];
    tagVocabularyError: string;
    tagVocabularyLoading: boolean;
    tagsError: string;
    tagsOpen: boolean;
    tagsSaving: boolean;
    toggleOwnershipPanel: () => void;
    toggleTagsPanel: () => void;
  } {
    const {
        bulkOwnershipButtonRef,
        bulkTagsButtonRef,
        moveRequest,
        ownershipError,
        ownershipOpen,
        ownershipSaving,
        setMoveRequest,
        setOwnershipError,
        setOwnershipOpen,
        setOwnershipSaving,
        setTagVocabulary,
        setTagVocabularyError,
        setTagVocabularyLoading,
        setTagsError,
        setTagsOpen,
        setTagsSaving,
        tagVocabulary,
        tagVocabularyError,
        tagVocabularyLoading,
        tagsError,
        tagsOpen,
        tagsSaving,
      } = useBulkNoteEditingState({ collectionId, selectedIds }),
      openMoveDialog = function openMoveDialog(
        noteIds: readonly number[],
      ): void {
        if (!canMoveNotes || noteIds.length === 0) {
          return;
        }

        setActionError("");
        setMoveRequest({ noteIds });
      },
      openMoveForSelection = function openMoveForSelection(): void {
        // The dialog moves the selection in the order the table shows it, not in
        // The order the checkboxes were ticked.
        const selected = new Set(selectedIdsRef.current);
        openMoveDialog(
          orderedNotes
            .filter((note) => selected.has(note.id))
            .map((note) => note.id),
        );
      },
      openMoveForNote = function openMoveForNote(noteId: number): void {
        openMoveDialog([noteId]);
      },
      openTagsPanel = function openTagsPanel(): void {
        setTagVocabulary([]);
        setTagVocabularyError("");
        setTagsError("");
        // One anchored panel at a time: the bar can carry two now, and stacking
        // Them would hide the table they both describe.
        setOwnershipOpen(false);
        setOwnershipError("");
        setTagsOpen(true);
      },
      closeTagsPanel = function closeTagsPanel(): void {
        setTagsOpen(false);
        setTagsError("");
        setTagVocabularyLoading(false);
        requestAnimationFrame(() => bulkTagsButtonRef.current?.focus());
      },
      toggleTagsPanel = function toggleTagsPanel(): void {
        if (tagsOpen) {
          closeTagsPanel();
          return;
        }

        openTagsPanel();
      },
      openOwnershipPanel = function openOwnershipPanel(): void {
        setOwnershipError("");
        setTagsOpen(false);
        setTagsError("");
        setOwnershipOpen(true);
      },
      closeOwnershipPanel = function closeOwnershipPanel(): void {
        setOwnershipOpen(false);
        setOwnershipError("");
        requestAnimationFrame(() => bulkOwnershipButtonRef.current?.focus());
      },
      toggleOwnershipPanel = function toggleOwnershipPanel(): void {
        if (ownershipOpen) {
          closeOwnershipPanel();
          return;
        }

        openOwnershipPanel();
      },
      applyTags = async function applyTags(change: {
        readonly add: readonly string[];
        readonly remove: readonly string[];
      }): Promise<void> {
        await applyNoteTagsChange(change, {
          bulkTagsButtonRef,
          collectionId,
          loadNotes,
          selectedNotes,
          setActionError,
          setTagsError,
          setTagsOpen,
          setTagsSaving,
          showToast,
          tagsSaving,
        });
      },
      applyOwnership = async function applyOwnership(
        isOwned: boolean,
      ): Promise<void> {
        await applyNoteOwnershipChange(isOwned, {
          bulkOwnershipButtonRef,
          collectionId,
          loadNotes,
          ownershipSaving,
          selectedNotes,
          setActionError,
          setOwnershipError,
          setOwnershipOpen,
          setOwnershipSaving,
          showToast,
        });
      },
      handleClearAllTags = async function handleClearAllTags(
        tagNames: readonly string[],
      ): Promise<void> {
        if (tagsSaving || tagNames.length === 0) {
          return;
        }

        // The dialog is modal but the selection that opened it is not frozen:
        // Abort if it changed underneath, rather than wiping Tags from rows the
        // Collector no longer has selected.
        const expectedIds = selectedNotes.map((note) => note.id).join(","),
          confirmed = await requestConfirmation({
            body: "Every selected note loses every tag.",
            confirmLabel: "Remove all tags",
            title: `Remove all tags from ${selectedNotes.length} note${noteSuffix(selectedNotes.length)}?`,
          });

        if (confirmed && selectedIdsRef.current.join(",") === expectedIds) {
          await applyTags({ add: [], remove: tagNames });
        }
      },
      // A move that stays on this table: the rows are gone, so the selection goes
      // With them, and the toast names the destination. A same-collection no-op
      // Passes no ids, so nothing leaves the table.
      handleMoveStayed = function handleMoveStayed(
        message?: LockedReactNode,
        movedIds: readonly number[] = [],
      ): void {
        if (movedIds.length > 0) {
          // Renumber like a delete: the backend closes the source gap, so the ID
          // Column must not keep stale values.
          setNotes((current) => dropNotesAndRenumber(current, movedIds));
          onNotesRemoved?.(movedIds);
        }

        clearSelection();

        if (message !== null && !EMPTY_TOAST_VALUES.has(message)) {
          showToast(message);
        }
      };

    return {
      applyOwnership,
      applyTags,
      bulkOwnershipButtonRef,
      bulkTagsButtonRef,
      closeOwnershipPanel,
      closeTagsPanel,
      handleClearAllTags,
      handleMoveStayed,
      moveRequest,
      openMoveForNote,
      openMoveForSelection,
      openOwnershipPanel,
      openTagsPanel,
      ownershipError,
      ownershipOpen,
      ownershipSaving,
      setMoveRequest,
      tagVocabulary,
      tagVocabularyError,
      tagVocabularyLoading,
      tagsError,
      tagsOpen,
      tagsSaving,
      toggleOwnershipPanel,
      toggleTagsPanel,
    };
  };

export default useBulkNoteEditing;
