import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import chooseLazy from "./choose-lazy";
import errorsModule from "./errors";
import noteRowsModule from "./note-rows";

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

interface UseBulkNoteEditingStateOptions {
  readonly collectionId: number | undefined;
  readonly selectedIds: readonly number[];
}

interface BulkPanelSetters {
  readonly setOwnershipError: Dispatch<SetStateAction<string>>;
  readonly setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagsError: Dispatch<SetStateAction<string>>;
  readonly setTagsOpen: Dispatch<SetStateAction<boolean>>;
}

interface TagFetchKeySetters {
  readonly setPreviousTagFetchKey: Dispatch<SetStateAction<string | undefined>>;
  readonly setTagVocabularyError: Dispatch<SetStateAction<string>>;
  readonly setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
}

interface WriteRepaintOptions {
  readonly onRepaintError: (message: string) => void;
  readonly onWriteError: (message: string) => void;
  readonly repaint: () => Promise<readonly DomainTypes.Note[]>;
  readonly write: () => Promise<unknown>;
}

interface TagsEditContext {
  readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly collectionId: number | undefined;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly setActionError: (message: string) => void;
  readonly setTagsError: Dispatch<SetStateAction<string>>;
  readonly setTagsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagsSaving: Dispatch<SetStateAction<boolean>>;
  readonly showToast: (message: LockedReactNode) => void;
  readonly tagsSaving: boolean;
}

interface OwnershipEditContext {
  readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly collectionId: number | undefined;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly ownershipSaving: boolean;
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly setActionError: (message: string) => void;
  readonly setOwnershipError: Dispatch<SetStateAction<string>>;
  readonly setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  readonly setOwnershipSaving: Dispatch<SetStateAction<boolean>>;
  readonly showToast: (message: LockedReactNode) => void;
}

interface OwnershipStart {
  readonly collectionId: number;
  readonly noteIds: readonly number[];
}

// The bulk surfaces above the rows: the Move dialog and the Tag and Ownership
// Panels. Each one stages a change against the selection and makes one write.
const { getTags, updateNotesOwned, updateNotesTags } = apiModule,
  { dropNotesAndRenumber } = noteRowsModule,
  { errorMessage } = errorsModule,
  EMPTY_TOAST_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  resetPanelsForSelectionChange = function resetPanelsForSelectionChange({
    setOwnershipError,
    setOwnershipOpen,
    setTagsError,
    setTagsOpen,
  }: BulkPanelSetters): void {
    setTagsOpen(false);
    setTagsError("");
    setOwnershipOpen(false);
    setOwnershipError("");
  },
  syncTagFetchKey = function syncTagFetchKey(
    {
      setPreviousTagFetchKey,
      setTagVocabularyError,
      setTagVocabularyLoading,
    }: TagFetchKeySetters,
    tagFetchKey: string | undefined,
  ): void {
    setPreviousTagFetchKey(tagFetchKey);
    if (tagFetchKey === undefined) {
      return;
    }

    setTagVocabularyLoading(true);
    setTagVocabularyError("");
  },
  useBulkNoteEditingState = function useBulkNoteEditingState({
    collectionId,
    selectedIds,
  }: UseBulkNoteEditingStateOptions): {
    bulkOwnershipButtonRef: RefObject<HTMLButtonElement | null>;
    bulkTagsButtonRef: RefObject<HTMLButtonElement | null>;
    moveRequest: { noteIds: readonly number[] } | undefined;
    ownershipError: string;
    ownershipOpen: boolean;
    ownershipSaving: boolean;
    setMoveRequest: Dispatch<
      SetStateAction<{ noteIds: readonly number[] } | undefined>
    >;
    setOwnershipError: Dispatch<SetStateAction<string>>;
    setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
    setOwnershipSaving: Dispatch<SetStateAction<boolean>>;
    setTagVocabulary: Dispatch<SetStateAction<readonly string[]>>;
    setTagVocabularyError: Dispatch<SetStateAction<string>>;
    setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
    setTagsError: Dispatch<SetStateAction<string>>;
    setTagsOpen: Dispatch<SetStateAction<boolean>>;
    setTagsSaving: Dispatch<SetStateAction<boolean>>;
    tagVocabulary: readonly string[];
    tagVocabularyError: string;
    tagVocabularyLoading: boolean;
    tagsError: string;
    tagsOpen: boolean;
    tagsSaving: boolean;
  } {
    // The one Move dialog, opened by the bulk bar or a row menu. It holds the
    // Notes as an ordered list, because a bulk move keeps the order the
    // Collector sees in the table.
    const [moveRequest, setMoveRequest] = useState<
        { noteIds: readonly number[] } | undefined
      >(),
      // The bulk Tag panel. The Table owns the open state, the vocabulary fetch and
      // The write; the panel only stages an add/remove set against the selection.
      [tagsOpen, setTagsOpen] = useState(false),
      [tagVocabulary, setTagVocabulary] = useState<readonly string[]>([]),
      [tagVocabularyLoading, setTagVocabularyLoading] = useState(false),
      [tagVocabularyError, setTagVocabularyError] = useState(""),
      [tagsSaving, setTagsSaving] = useState(false),
      [tagsError, setTagsError] = useState(""),
      bulkTagsButtonReference = useRef<HTMLButtonElement | null>(null),
      // The bulk Ownership panel follows the same shape: one panel, one staged
      // Choice, one write. It replaces the old Mark owned / Mark unowned pair.
      [ownershipOpen, setOwnershipOpen] = useState(false),
      [ownershipSaving, setOwnershipSaving] = useState(false),
      [ownershipError, setOwnershipError] = useState(""),
      bulkOwnershipButtonReference = useRef<HTMLButtonElement | null>(null),
      // A staged change belongs to the selection it was built against: any row
      // Checkbox or Select all change closes the open panel and discards it.
      [previousSelectedIds, setPreviousSelectedIds] = useState(selectedIds),
      tagFetchKey = chooseLazy(
        tagsOpen &&
          collectionId !== undefined &&
          Number.isInteger(collectionId),
        () => `${collectionId}`,
        (): undefined => {},
      ),
      [previousTagFetchKey, setPreviousTagFetchKey] = useState<
        string | undefined
      >();

    if (previousSelectedIds !== selectedIds) {
      setPreviousSelectedIds(selectedIds);
      resetPanelsForSelectionChange({
        setOwnershipError,
        setOwnershipOpen,
        setTagsError,
        setTagsOpen,
      });
    }

    if (previousTagFetchKey !== tagFetchKey) {
      syncTagFetchKey(
        {
          setPreviousTagFetchKey,
          setTagVocabularyError,
          setTagVocabularyLoading,
        },
        tagFetchKey,
      );
    }

    useEffect(() => {
      if (tagFetchKey === undefined || collectionId === undefined) {
        return (): void => {};
      }

      let isActive = true;

      const applyVocabulary = function applyVocabulary(
          tags: readonly string[],
        ): void {
          if (isActive) {
            setTagVocabulary(tags);
          }
        },
        loadTagVocabulary = async function loadTagVocabulary(): Promise<void> {
          try {
            const payload = await getTags(collectionId);
            applyVocabulary(
              payload.tags.map((tag) => tag.name).filter(Boolean),
            );
          } catch (fetchError) {
            if (!isActive) {
              return;
            }

            // The panel merges the selection's own Tags in, so a failed fetch
            // Degrades the suggestions instead of blocking the edit.
            setTagVocabulary([]);
            setTagVocabularyError(errorMessage(fetchError));
          } finally {
            if (isActive) {
              setTagVocabularyLoading(false);
            }
          }
        };

      void loadTagVocabulary();

      return (): void => {
        isActive = false;
      };
    }, [collectionId, tagFetchKey]);

    return {
      bulkOwnershipButtonRef: bulkOwnershipButtonReference,
      bulkTagsButtonRef: bulkTagsButtonReference,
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
    };
  },
  noteSuffix = function noteSuffix(count: number): string {
    if (count === 1) {
      return "";
    }

    return "s";
  },
  ownershipLabel = function ownershipLabel(isOwned: boolean): string {
    if (isOwned) {
      return "owned";
    }

    return "unowned";
  },
  doesWriteAndRepaint = async function doesWriteAndRepaint({
    onRepaintError,
    onWriteError,
    repaint,
    write,
  }: WriteRepaintOptions): Promise<boolean> {
    try {
      await write();
    } catch (actionError) {
      // Keep the panel and its staged change so the collector can retry
      // Without rebuilding it.
      onWriteError(errorMessage(actionError));
      return false;
    }

    try {
      // Repaint from the server rather than patching the rows locally: the
      // Request may have created Tags this table has never seen.
      await repaint();
    } catch (error) {
      // The write landed; a failed repaint must not read as a failed write.
      onRepaintError(errorMessage(error));
    }

    return true;
  },
  finishTagsUpdate = function finishTagsUpdate(
    noteIds: readonly number[],
    context: TagsEditContext,
  ): void {
    context.setTagsOpen(false);
    context.setTagsSaving(false);
    context.showToast(
      `Tags updated on ${noteIds.length} note${noteSuffix(noteIds.length)}`,
    );
    requestAnimationFrame(() => context.bulkTagsButtonRef.current?.focus());
  },
  finishOwnershipUpdate = function finishOwnershipUpdate(
    noteIds: readonly number[],
    isOwned: boolean,
    context: OwnershipEditContext,
  ): void {
    context.setOwnershipOpen(false);
    context.setOwnershipSaving(false);
    context.showToast(
      `Marked ${noteIds.length} note${noteSuffix(noteIds.length)} as ${ownershipLabel(isOwned)}`,
    );
    requestAnimationFrame(() =>
      context.bulkOwnershipButtonRef.current?.focus(),
    );
  },
  applyNoteTagsChange = async function applyNoteTagsChange(
    {
      add,
      remove,
    }: { readonly add: readonly string[]; readonly remove: readonly string[] },
    context: TagsEditContext,
  ): Promise<void> {
    const { collectionId } = context,
      noteIds = context.selectedNotes.map((note) => note.id);

    if (
      collectionId === undefined ||
      context.tagsSaving ||
      (add.length === 0 && remove.length === 0)
    ) {
      return;
    }

    context.setTagsError("");
    context.setTagsSaving(true);

    if (
      !(await doesWriteAndRepaint({
        onRepaintError: context.setActionError,
        onWriteError: context.setTagsError,
        repaint: context.loadNotes,
        write: async () =>
          updateNotesTags({ add, collectionId, noteIds, remove }),
      }))
    ) {
      context.setTagsSaving(false);
      return;
    }

    finishTagsUpdate(noteIds, context);
  },
  startOwnershipChange = function startOwnershipChange(
    context: OwnershipEditContext,
  ): OwnershipStart | undefined {
    const { collectionId } = context,
      noteIds = context.selectedNotes.map((note) => note.id);

    if (
      collectionId === undefined ||
      context.ownershipSaving ||
      noteIds.length === 0
    ) {
      return undefined;
    }

    context.setActionError("");
    context.setOwnershipError("");
    context.setOwnershipSaving(true);
    return { collectionId, noteIds };
  },
  applyNoteOwnershipChange = async function applyNoteOwnershipChange(
    isOwned: boolean,
    context: OwnershipEditContext,
  ): Promise<void> {
    const start = startOwnershipChange(context);

    if (!start) {
      return;
    }

    {
      const updated = await doesWriteAndRepaint({
        onRepaintError: context.setActionError,
        onWriteError: context.setOwnershipError,
        repaint: context.loadNotes,
        write: async () =>
          updateNotesOwned(start.collectionId, start.noteIds, isOwned),
      });

      if (!updated) {
        context.setOwnershipSaving(false);
        return;
      }

      finishOwnershipUpdate(start.noteIds, isOwned, context);
    }
  },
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
