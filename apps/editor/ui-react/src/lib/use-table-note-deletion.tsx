import type DomainTypes from "../types/domain";
import type TableNoteDeletionTypes from "./use-table-note-deletion.types";
import apiModule from "./api";
import errorsModule from "./errors";
import noteClipboardModule from "./note-clipboard";
import noteDeletionConfirmModule from "./use-table-note-deletion-confirm";
import noteDeletionHelpersModule from "./use-table-note-deletion-helpers";
import noteRowsModule from "./note-rows";

type UseTableNoteDeletionOptions =
  TableNoteDeletionTypes["useTableNoteDeletionOptions"];

interface UseTableNoteDeletionResult {
  readonly handleBulkDelete: (reportWorkStarted?: () => void) => Promise<void>;
  readonly handleCopyNoteDetails: (note: DomainTypes.Note) => Promise<void>;
  readonly handleDeleteNote: (
    noteId: number,
    options?: { readonly fromSlideshow?: boolean },
  ) => Promise<boolean>;
}

interface DeleteFocusRemoval {
  readonly noteId: number;
  readonly isFromSlideshow: boolean;
  readonly removal:
    | Readonly<{
        readonly emptiesView: boolean;
        readonly rowNoteId: number | undefined;
      }>
    | undefined;
  readonly slideshowLanding: number | undefined;
}

// Row and bulk deletion, plus the copy that shares the row menu with them. The
// Two paths land focus the same way and repaint from the server when the write
// Asks for it.
const { copyTextToClipboard, formatNoteAsTsvRow } = noteClipboardModule,
  { deleteNote } = apiModule,
  { errorMessage } = errorsModule,
  { deleteFocusAfterRemoval } = noteRowsModule,
  { bulkDeleteConfirmationOptions, singleDeleteConfirmationOptions } =
    noteDeletionConfirmModule,
  {
    applyLocalNoteRemoval,
    landNoteDeleteFocus,
    noteDeleteFocusRemoval,
    noteSlideshowLanding,
    recordSlideshowLanding,
  } = noteDeletionHelpersModule,
  deleteSelectedNotes = async function deleteSelectedNotes(
    options: UseTableNoteDeletionOptions,
    selectedIdsToDelete: readonly number[],
  ): Promise<void> {
    await Promise.all(
      selectedIdsToDelete.map(async (id) =>
        deleteNote(id, options.collectionId),
      ),
    );
  },
  reportBulkDeleteFailure = function reportBulkDeleteFailure(
    options: UseTableNoteDeletionOptions,
    actionError: unknown,
  ): void {
    // A failed bulk action must not leave a focus request behind for the next
    // List change to pick up.
    Reflect.set(options.deferredRowFocusNoteIdRef, "current", undefined);
    options.setActionError(errorMessage(actionError));
  },
  deleteAndLandBulk = async function deleteAndLandBulk(
    options: UseTableNoteDeletionOptions,
    selectedIdsToDelete: readonly number[],
  ): Promise<void> {
    // Land the cursor where the selection started: the row that takes the
    // Topmost deleted slot, or the new last row when the selection ran to the
    // End.
    const removal = deleteFocusAfterRemoval(
      options.orderedNotes,
      selectedIdsToDelete,
    );

    await deleteSelectedNotes(options, selectedIdsToDelete);
    // Request the landing focus before the refetch sets the list, so the
    // Request can never be flushed after the render it belongs to.
    options.landFocusAfterDelete(removal);
    await options.loadNotes();
    options.setSelectedIds([]);
  },
  executeBulkDelete = async function executeBulkDelete(
    options: UseTableNoteDeletionOptions,
    selectedIdsToDelete: readonly number[],
    reportWorkStarted?: () => void,
  ): Promise<void> {
    const reportStarted = reportWorkStarted ?? ((): void => undefined);

    try {
      // From here the rows are going away, so the bar may say it is working.
      reportStarted();
      await deleteAndLandBulk(options, selectedIdsToDelete);
    } catch (actionError) {
      reportBulkDeleteFailure(options, actionError);
    }
  },
  doesRequestBulkDeleteConfirmation =
    async function doesRequestBulkDeleteConfirmation(
      options: UseTableNoteDeletionOptions,
    ): Promise<boolean> {
      const confirmation = bulkDeleteConfirmationOptions(
        options.selectedIds,
        options.orderedNotes,
        options.selectedIdSet,
      );
      return options.requestConfirmation(confirmation);
    },
  performBulkDelete = async function performBulkDelete(
    options: UseTableNoteDeletionOptions,
    reportWorkStarted?: () => void,
  ): Promise<void> {
    if (options.selectedIds.length === 0) {
      return;
    }
    options.setActionError("");
    const confirmed = await doesRequestBulkDeleteConfirmation(options);
    if (!confirmed) {
      return;
    }
    await executeBulkDelete(options, options.selectedIds, reportWorkStarted);
  },
  getNoteDeletionContext = function getNoteDeletionContext(
    options: UseTableNoteDeletionOptions,
    noteId: number,
    isFromSlideshow: boolean,
  ): DeleteFocusRemoval {
    return {
      isFromSlideshow,
      noteId,
      removal: noteDeleteFocusRemoval(
        isFromSlideshow,
        options.orderedNotes,
        noteId,
      ),
      slideshowLanding: noteSlideshowLanding(
        isFromSlideshow,
        options.slideshowNotes,
        noteId,
      ),
    };
  },
  applyNoteDeleteResult = function applyNoteDeleteResult(
    options: UseTableNoteDeletionOptions,
    deletion: DeleteFocusRemoval,
  ): void {
    recordSlideshowLanding(options.pendingSlideshowLandingRef, {
      fromSlideshow: deletion.isFromSlideshow,
      noteId: deletion.noteId,
      slideshowLanding: deletion.slideshowLanding,
    });
    applyLocalNoteRemoval(
      deletion.noteId,
      options.setNotes,
      options.setSelectedIds,
    );
    landNoteDeleteFocus(
      deletion.isFromSlideshow,
      deletion.removal,
      options.landFocusAfterDelete,
    );
  },
  doesPerformNoteDelete = async function doesPerformNoteDelete(
    options: UseTableNoteDeletionOptions,
    noteId: number,
    isFromSlideshow: boolean,
  ): Promise<boolean> {
    // Work out where the screen lands before the note leaves the list: for the
    // Table, the row that slips into the deleted note's slot; for the slideshow,
    // The note that takes its place.
    const deletion = getNoteDeletionContext(options, noteId, isFromSlideshow);

    try {
      await deleteNote(noteId, options.collectionId);
      applyNoteDeleteResult(options, deletion);
      return true;
    } catch (deleteError) {
      options.setActionError(errorMessage(deleteError));
      return false;
    }
  },
  findNoteForDeletion = function findNoteForDeletion(
    notes: readonly DomainTypes.Note[],
    slideshowNotes: readonly DomainTypes.Note[],
    noteId: number,
  ): DomainTypes.Note | undefined {
    return (
      notes.find((entry) => entry.id === noteId) ??
      slideshowNotes.find((entry) => entry.id === noteId) ??
      undefined
    );
  },
  doesHandleDeleteNote = async function doesHandleDeleteNote(
    options: UseTableNoteDeletionOptions,
    noteId: number,
    { fromSlideshow = false }: { readonly fromSlideshow?: boolean } = {},
  ): Promise<boolean> {
    const note = findNoteForDeletion(
        options.notes,
        options.slideshowNotes,
        noteId,
      ),
      confirmation = singleDeleteConfirmationOptions(note, noteId),
      confirmed = await options.requestConfirmation(confirmation);

    if (!confirmed) {
      return false;
    }
    options.setActionError("");
    return doesPerformNoteDelete(options, noteId, fromSlideshow);
  },
  copyNoteDetails = async function copyNoteDetails(
    options: UseTableNoteDeletionOptions,
    note: DomainTypes.Note,
  ): Promise<void> {
    try {
      await copyTextToClipboard(formatNoteAsTsvRow(note));
      options.setActionError("");
    } catch {
      options.setActionError("Could not copy note details to clipboard.");
    }
  },
  createNoteDeletionActions = function createNoteDeletionActions(
    options: UseTableNoteDeletionOptions,
  ): UseTableNoteDeletionResult {
    return {
      handleBulkDelete: async (reportWorkStarted): Promise<void> => {
        await performBulkDelete(options, reportWorkStarted);
      },
      handleCopyNoteDetails: async (note): Promise<void> => {
        await copyNoteDetails(options, note);
      },
      handleDeleteNote: async (noteId, deleteOptions): Promise<boolean> =>
        doesHandleDeleteNote(options, noteId, deleteOptions),
    };
  },
  useTableNoteDeletion = function useTableNoteDeletion(
    options: UseTableNoteDeletionOptions,
  ): UseTableNoteDeletionResult {
    return createNoteDeletionActions(options);
  };

export default useTableNoteDeletion;
