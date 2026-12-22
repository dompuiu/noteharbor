import {
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import chooseLazy from "./choose-lazy";
import errorsModule from "./errors";
import noteRowsModule from "./note-rows";

interface ConfirmOptions {
  body?: string;
  children?: ReactNode;
  confirmLabel?: string;
  title: string;
}

interface UseBulkNoteEditingOptions {
  canMoveNotes: boolean;
  clearSelection: () => void;
  collectionId: number | undefined;
  loadNotes: () => Promise<DomainTypes.Note[]>;
  onNotesRemoved?: (noteIds: number[]) => void;
  orderedNotes: DomainTypes.Note[];
  requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  selectedIds: number[];
  selectedIdsRef: RefObject<number[]>;
  selectedNotes: DomainTypes.Note[];
  setActionError: (message: string) => void;
  setNotes: Dispatch<SetStateAction<DomainTypes.Note[]>>;
  showToast: (message: ReactNode) => void;
}

interface UseBulkNoteEditingStateOptions {
  collectionId: number | undefined;
  selectedIds: number[];
}

interface BulkPanelSetters {
  setOwnershipError: Dispatch<SetStateAction<string>>;
  setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  setTagsError: Dispatch<SetStateAction<string>>;
  setTagsOpen: Dispatch<SetStateAction<boolean>>;
}

interface TagFetchKeySetters {
  setPreviousTagFetchKey: Dispatch<SetStateAction<string | undefined>>;
  setTagVocabularyError: Dispatch<SetStateAction<string>>;
  setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
}

interface WriteRepaintOptions {
  onRepaintError: (message: string) => void;
  onWriteError: (message: string) => void;
  repaint: () => Promise<DomainTypes.Note[]>;
  write: () => Promise<unknown>;
}

interface TagsEditContext {
  bulkTagsButtonRef: RefObject<HTMLButtonElement | null>;
  collectionId: number | undefined;
  loadNotes: () => Promise<DomainTypes.Note[]>;
  selectedNotes: DomainTypes.Note[];
  setActionError: (message: string) => void;
  setTagsError: Dispatch<SetStateAction<string>>;
  setTagsOpen: Dispatch<SetStateAction<boolean>>;
  setTagsSaving: Dispatch<SetStateAction<boolean>>;
  showToast: (message: ReactNode) => void;
  tagsSaving: boolean;
}

interface OwnershipEditContext {
  bulkOwnershipButtonRef: RefObject<HTMLButtonElement | null>;
  collectionId: number | undefined;
  loadNotes: () => Promise<DomainTypes.Note[]>;
  ownershipSaving: boolean;
  selectedNotes: DomainTypes.Note[];
  setActionError: (message: string) => void;
  setOwnershipError: Dispatch<SetStateAction<string>>;
  setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  setOwnershipSaving: Dispatch<SetStateAction<boolean>>;
  showToast: (message: ReactNode) => void;
}

interface OwnershipStart {
  collectionId: number;
  noteIds: number[];
}

// The bulk surfaces above the rows: the Move dialog and the Tag and Ownership
// Panels. Each one stages a change against the selection and makes one write.
const { getTags, updateNotesOwned, updateNotesTags } = apiModule,
  { dropNotesAndRenumber } = noteRowsModule,
  { errorMessage } = errorsModule,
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
    if (tagFetchKey == undefined) {
      return;
    }

    setTagVocabularyLoading(true);
    setTagVocabularyError("");
  },
  useBulkNoteEditingState = function useBulkNoteEditingState({
    collectionId,
    selectedIds,
  }: UseBulkNoteEditingStateOptions) {
    // The one Move dialog, opened by the bulk bar or a row menu. It holds the
    // Notes as an ordered list, because a bulk move keeps the order the
    // Collector sees in the table.
    const [moveRequest, setMoveRequest] = useState<
        { noteIds: number[] } | undefined
      >(),
      // The bulk Tag panel. The Table owns the open state, the vocabulary fetch and
      // The write; the panel only stages an add/remove set against the selection.
      [tagsOpen, setTagsOpen] = useState(false),
      [tagVocabulary, setTagVocabulary] = useState<string[]>([]),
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
        tagsOpen && collectionId != undefined && Number.isInteger(collectionId),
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
      if (tagFetchKey == undefined || collectionId == undefined) {
        return;
      }

      let isActive = true;

      const applyVocabulary = function applyVocabulary(tags: string[]): void {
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

      return () => {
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
      onWriteError((actionError as ApiTypes.ApiError).message);
      return false;
    }

    try {
      // Repaint from the server rather than patching the rows locally: the
      // Request may have created Tags this table has never seen.
      await repaint();
    } catch (error) {
      // The write landed; a failed repaint must not read as a failed write.
      onRepaintError((error as ApiTypes.ApiError).message);
    }

    return true;
  },
  finishTagsUpdate = function finishTagsUpdate(
    noteIds: number[],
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
    noteIds: number[],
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
    { add, remove }: { add: string[]; remove: string[] },
    context: TagsEditContext,
  ): Promise<void> {
    const { collectionId } = context,
      noteIds = context.selectedNotes.map((note) => note.id);

    if (
      collectionId == undefined ||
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
        write: () => updateNotesTags({ add, collectionId, noteIds, remove }),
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
      collectionId == undefined ||
      context.ownershipSaving ||
      noteIds.length === 0
    ) {
      return;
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
        write: () =>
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
  }: UseBulkNoteEditingOptions) {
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
      openMoveDialog = function openMoveDialog(noteIds: number[]) {
        if (!canMoveNotes || noteIds.length === 0) {
          return;
        }

        setActionError("");
        setMoveRequest({ noteIds });
      },
      openMoveForSelection = function openMoveForSelection() {
        // The dialog moves the selection in the order the table shows it, not in
        // The order the checkboxes were ticked.
        const selected = new Set(selectedIdsRef.current);
        openMoveDialog(
          orderedNotes
            .filter((note) => selected.has(note.id))
            .map((note) => note.id),
        );
      },
      openMoveForNote = function openMoveForNote(noteId: number) {
        openMoveDialog([noteId]);
      },
      openTagsPanel = function openTagsPanel() {
        setTagVocabulary([]);
        setTagVocabularyError("");
        setTagsError("");
        // One anchored panel at a time: the bar can carry two now, and stacking
        // Them would hide the table they both describe.
        setOwnershipOpen(false);
        setOwnershipError("");
        setTagsOpen(true);
      },
      closeTagsPanel = function closeTagsPanel() {
        setTagsOpen(false);
        setTagsError("");
        setTagVocabularyLoading(false);
        requestAnimationFrame(() => bulkTagsButtonRef.current?.focus());
      },
      toggleTagsPanel = function toggleTagsPanel() {
        if (tagsOpen) {
          closeTagsPanel();
          return;
        }

        openTagsPanel();
      },
      openOwnershipPanel = function openOwnershipPanel() {
        setOwnershipError("");
        setTagsOpen(false);
        setTagsError("");
        setOwnershipOpen(true);
      },
      closeOwnershipPanel = function closeOwnershipPanel() {
        setOwnershipOpen(false);
        setOwnershipError("");
        requestAnimationFrame(() => bulkOwnershipButtonRef.current?.focus());
      },
      toggleOwnershipPanel = function toggleOwnershipPanel() {
        if (ownershipOpen) {
          closeOwnershipPanel();
          return;
        }

        openOwnershipPanel();
      },
      applyTags = async function applyTags(change: {
        add: string[];
        remove: string[];
      }) {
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
      applyOwnership = async function applyOwnership(isOwned: boolean) {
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
        tagNames: string[],
      ) {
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
        message?: ReactNode,
        movedIds: number[] = [],
      ) {
        if (movedIds.length > 0) {
          // Renumber like a delete: the backend closes the source gap, so the ID
          // Column must not keep stale values.
          setNotes((current) => dropNotesAndRenumber(current, movedIds));
          onNotesRemoved?.(movedIds);
        }

        clearSelection();

        if (message) {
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
