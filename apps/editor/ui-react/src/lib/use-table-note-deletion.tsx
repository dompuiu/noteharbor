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
  useTableNoteDeletion = function useTableNoteDeletion({
    collectionId,
    deferredRowFocusNoteIdRef,
    landFocusAfterDelete,
    loadNotes,
    notes,
    orderedNotes,
    pendingSlideshowLandingRef,
    requestConfirmation,
    selectedIdSet,
    selectedIds,
    setActionError,
    setNotes,
    setSelectedIds,
    slideshowNotes,
  }: UseTableNoteDeletionOptions): {
    handleBulkDelete: (reportWorkStarted?: () => void) => Promise<void>;
    handleCopyNoteDetails: (note: DomainTypes.Note) => Promise<void>;
    handleDeleteNote: (
      noteId: number,
      { fromSlideshow }?: { readonly fromSlideshow?: boolean },
    ) => Promise<boolean>;
  } {
    const executeBulkDelete = async function executeBulkDelete(
        selectedIdsToDelete: readonly number[],
        reportWorkStarted?: () => void,
      ): Promise<void> {
        const reportStarted = reportWorkStarted ?? ((): void => {});

        try {
          // From here the rows are going away, so the bar may say it is working.
          reportStarted();

          // Land the cursor where the selection started: the row that takes
          // The topmost deleted slot, or the new last row when the selection
          // Ran to the end.
          const removal = deleteFocusAfterRemoval(
            orderedNotes,
            selectedIdsToDelete,
          );

          await Promise.all(
            selectedIdsToDelete.map(async (id) => deleteNote(id, collectionId)),
          );
          // Request the landing focus before the refetch sets the list, so the
          // Request can never be flushed after the render it belongs to.
          landFocusAfterDelete(removal);
          await loadNotes();
          setSelectedIds([]);
        } catch (actionError) {
          // A failed bulk action must not leave a focus request behind for the
          // Next list change to pick up.
          Reflect.set(deferredRowFocusNoteIdRef, "current", undefined);
          setActionError(errorMessage(actionError));
        }
      },
      handleBulkDelete = async function handleBulkDelete(
        reportWorkStarted?: () => void,
      ): Promise<void> {
        if (selectedIds.length === 0) {
          return;
        }

        setActionError("");

        const options = bulkDeleteConfirmationOptions(
            selectedIds,
            orderedNotes,
            selectedIdSet,
          ),
          confirmed = await requestConfirmation(options);

        if (!confirmed) {
          return;
        }

        await executeBulkDelete(selectedIds, reportWorkStarted);
      },
      doesPerformNoteDelete = async function doesPerformNoteDelete(
        noteId: number,
        isFromSlideshow: boolean,
      ): Promise<boolean> {
        // Work out where the screen lands before the note leaves the list: for the
        // Table, the row that slips into the deleted note's slot (or the new last
        // Row when the deleted note was last); for the slideshow, the note that
        // Takes its place.
        const removal = noteDeleteFocusRemoval(
            isFromSlideshow,
            orderedNotes,
            noteId,
          ),
          slideshowLanding = noteSlideshowLanding(
            isFromSlideshow,
            slideshowNotes,
            noteId,
          );

        try {
          await deleteNote(noteId, collectionId);
          recordSlideshowLanding(pendingSlideshowLandingRef, {
            fromSlideshow: isFromSlideshow,
            noteId,
            slideshowLanding,
          });
          applyLocalNoteRemoval(noteId, setNotes, setSelectedIds);
          landNoteDeleteFocus(isFromSlideshow, removal, landFocusAfterDelete);
          return true;
        } catch (deleteError) {
          setActionError(errorMessage(deleteError));
          return false;
        }
      },
      doesHandleDeleteNote = async function doesHandleDeleteNote(
        noteId: number,
        { fromSlideshow = false }: { readonly fromSlideshow?: boolean } = {},
      ): Promise<boolean> {
        const note =
            notes.find((entry) => entry.id === noteId) ??
            slideshowNotes.find((entry) => entry.id === noteId) ??
            undefined,
          options = singleDeleteConfirmationOptions(note, noteId),
          confirmed = await requestConfirmation(options);

        if (!confirmed) {
          return false;
        }

        setActionError("");
        return doesPerformNoteDelete(noteId, fromSlideshow);
      },
      handleCopyNoteDetails = async function handleCopyNoteDetails(
        note: DomainTypes.Note,
      ): Promise<void> {
        try {
          await copyTextToClipboard(formatNoteAsTsvRow(note));
          setActionError("");
        } catch {
          setActionError("Could not copy note details to clipboard.");
        }
      };

    return {
      handleBulkDelete,
      handleCopyNoteDetails,
      handleDeleteNote: doesHandleDeleteNote,
    };
  };

export default useTableNoteDeletion;
