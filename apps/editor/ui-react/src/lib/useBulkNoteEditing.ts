import type { Dispatch, ReactNode, RefObject, SetStateAction } from "react";
import { getTags, updateNotesOwned, updateNotesTags } from "./api";
import { useEffect, useRef, useState } from "react";
import type { ApiError } from "../types/api";
import type { Note } from "../types/domain";
import { chooseLazy } from "./chooseLazy";
import { dropNotesAndRenumber } from "./noteRows";
import { errorMessage } from "./errors";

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
  loadNotes: () => Promise<Note[]>;
  onNotesRemoved?: (noteIds: number[]) => void;
  orderedNotes: Note[];
  requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  selectedIds: number[];
  selectedIdsRef: RefObject<number[]>;
  selectedNotes: Note[];
  setActionError: (message: string) => void;
  setNotes: Dispatch<SetStateAction<Note[]>>;
  showToast: (message: ReactNode) => void;
}

// The bulk surfaces above the rows: the Move dialog and the Tag and Ownership
// Panels. Each one stages a change against the selection and makes one write.
export const useBulkNoteEditing = function useBulkNoteEditing({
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
  // The one Move dialog, opened by the bulk bar or a row menu. It holds the
  // Notes as an ordered list, because a bulk move keeps the order the
  // Collector sees in the table.
  const [moveRequest, setMoveRequest] = useState<
      { noteIds: number[] } | undefined
    >(undefined),
    // The bulk Tag panel. The Table owns the open state, the vocabulary fetch and
    // The write; the panel only stages an add/remove set against the selection.
    [tagsOpen, setTagsOpen] = useState(false),
    [tagVocabulary, setTagVocabulary] = useState<string[]>([]),
    [tagVocabularyLoading, setTagVocabularyLoading] = useState(false),
    [tagVocabularyError, setTagVocabularyError] = useState(""),
    [tagsSaving, setTagsSaving] = useState(false),
    [tagsError, setTagsError] = useState(""),
    bulkTagsButtonRef = useRef<HTMLButtonElement | null>(null),
    // The bulk Ownership panel follows the same shape: one panel, one staged
    // Choice, one write. It replaces the old Mark owned / Mark unowned pair.
    [ownershipOpen, setOwnershipOpen] = useState(false),
    [ownershipSaving, setOwnershipSaving] = useState(false),
    [ownershipError, setOwnershipError] = useState(""),
    bulkOwnershipButtonRef = useRef<HTMLButtonElement | null>(null),
    // A staged change belongs to the selection it was built against: any row
    // Checkbox or Select all change closes the open panel and discards it.
    [previousSelectedIds, setPreviousSelectedIds] = useState(selectedIds);
  if (previousSelectedIds !== selectedIds) {
    setPreviousSelectedIds(selectedIds);
    setTagsOpen(false);
    setTagsError("");
    setOwnershipOpen(false);
    setOwnershipError("");
  }

  {
    const tagFetchKey = chooseLazy(
        tagsOpen && collectionId != undefined && Number.isInteger(collectionId),
        () => `${collectionId}`,
        () => undefined,
      ),
      [previousTagFetchKey, setPreviousTagFetchKey] = useState<
        string | undefined
      >(undefined);
    if (previousTagFetchKey !== tagFetchKey) {
      setPreviousTagFetchKey(tagFetchKey);
      if (tagFetchKey != undefined) {
        setTagVocabularyLoading(true);
        setTagVocabularyError("");
      }
    }

    useEffect(() => {
      if (tagFetchKey == undefined || collectionId == undefined) {
        return;
      }

      let active = true;

      getTags(collectionId)
        .then((payload) => {
          if (active) {
            setTagVocabulary(
              payload.tags.map((tag) => tag.name).filter(Boolean),
            );
          }
        })
        .catch((fetchError) => {
          if (active) {
            // The panel merges the selection's own Tags in, so a failed fetch
            // Degrades the suggestions instead of blocking the edit.
            setTagVocabulary([]);
            setTagVocabularyError(errorMessage(fetchError));
          }
        })
        .finally(() => {
          if (active) {
            setTagVocabularyLoading(false);
          }
        });

      return () => {
        active = false;
      };
    }, [collectionId, tagFetchKey]);
  }

  let openMoveDialog = function openMoveDialog(noteIds: number[]) {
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
    applyTags = async function applyTags({
      add,
      remove,
    }: {
      add: string[];
      remove: string[];
    }) {
      if (
        collectionId == undefined ||
        tagsSaving ||
        (add.length === 0 && remove.length === 0)
      ) {
        return;
      }

      const noteIds = selectedNotes.map((note) => note.id);
      setTagsError("");
      setTagsSaving(true);

      try {
        await updateNotesTags(collectionId, noteIds, add, remove);
      } catch (actionError) {
        // Keep the panel and its staged lists so the collector can retry without
        // Rebuilding the change.
        setTagsError((actionError as ApiError).message);
        setTagsSaving(false);
        return;
      }

      try {
        // Repaint from the server rather than patching the rows locally: the
        // Request may have created Tags this table has never seen.
        await loadNotes();
      } catch (error) {
        // The write landed; a failed repaint must not read as a failed write.
        setActionError((error as ApiError).message);
      }

      setTagsOpen(false);
      setTagsSaving(false);
      let text;
      if (noteIds.length === 1) {
        text = "";
      } else {
        text = "s";
      }
      showToast(`Tags updated on ${noteIds.length} note${text}`);
      requestAnimationFrame(() => bulkTagsButtonRef.current?.focus());
    },
    applyOwnership = async function applyOwnership(owned: boolean) {
      if (ownershipSaving || collectionId == undefined) {
        return;
      }

      const noteIds = selectedNotes.map((note) => note.id);

      if (noteIds.length === 0) {
        return;
      }

      setActionError("");
      setOwnershipError("");
      setOwnershipSaving(true);

      try {
        await updateNotesOwned(collectionId, noteIds, owned);
      } catch (actionError) {
        // Keep the panel and its staged choice so the collector can retry.
        setOwnershipError((actionError as ApiError).message);
        setOwnershipSaving(false);
        return;
      }

      try {
        // Repaint from the server so the rows carry the flag the write landed,
        // Not just the one the panel asked for.
        await loadNotes();
      } catch (error) {
        // The write landed; a failed repaint must not read as a failed write.
        setActionError((error as ApiError).message);
      }

      setOwnershipOpen(false);
      setOwnershipSaving(false);
      let text, text2;
      if (noteIds.length === 1) {
        text = "";
      } else {
        text = "s";
      }

      if (owned) {
        text2 = "owned";
      } else {
        text2 = "unowned";
      }
      showToast(`Marked ${noteIds.length} note${text} as ${text2}`);
      requestAnimationFrame(() => bulkOwnershipButtonRef.current?.focus());
    },
    handleClearAllTags = async function handleClearAllTags(tagNames: string[]) {
      if (tagsSaving || tagNames.length === 0) {
        return;
      }

      // The dialog is modal but the selection that opened it is not frozen:
      // Abort if it changed underneath, rather than wiping Tags from rows the
      // Collector no longer has selected.
      const expectedIds = selectedNotes.map((note) => note.id).join(",");
      let confirmed, titleText;

      if (selectedNotes.length === 1) {
        titleText = "";
      } else {
        titleText = "s";
      }
      confirmed = await requestConfirmation({
        body: "Every selected note loses every tag.",
        confirmLabel: "Remove all tags",
        title: `Remove all tags from ${selectedNotes.length} note${titleText}?`,
      });

      if (confirmed && selectedIdsRef.current.join(",") === expectedIds) {
        await applyTags({ add: [], remove: tagNames });
      }
    },
    // A move that stays on this table: the rows are gone, so the selection goes
    // With them, and the toast names the destination. A same-collection no-op
    // Passes no ids, so nothing leaves the table.
    handleMoveStayed = function handleMoveStayed(
      message: ReactNode | undefined,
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
