import type { Dispatch, ReactNode, RefObject, SetStateAction } from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import noteClipboardModule from "./note-clipboard";
import noteRowsModule from "./note-rows";
import tableCellsModule from "./table-cells";

// Row and bulk deletion, plus the copy that shares the row menu with them. The
// Two paths land focus the same way and repaint from the server when the write
// Asks for it.
const { copyTextToClipboard, formatNoteAsTsvRow } = noteClipboardModule,
  {
    deleteFocusAfterRemoval,
    dropNoteAndRenumber,
    noteDisplayName,
    noteIdentityDetails,
    slideshowLandingNoteId,
  } = noteRowsModule,
  { deleteNote } = apiModule,
  { noteThumbnailPath } = tableCellsModule,
  ConfirmNoteListItem = function ConfirmNoteListItem({
    note,
  }: {
    note: DomainTypes.Note;
  }) {
    return (
      <li>
        <span className="confirm-note-name">{noteDisplayName(note)}</span>
        <span className="confirm-note-sub">{noteIdentityDetails(note)}</span>
      </li>
    );
  },
  ConfirmNoteList = function ConfirmNoteList({
    listedNotes,
    remainingCount,
  }: {
    listedNotes: DomainTypes.Note[];
    remainingCount: number;
  }) {
    return (
      <div className="confirm-note-list">
        <ul>
          {listedNotes.map((note) => {
            const returnValue = (
              <ConfirmNoteListItem key={note.id} note={note} />
            );
            return returnValue;
          })}
        </ul>
        {remainingCount > 0 && (
          <p className="confirm-note-more">and {remainingCount} more</p>
        )}
      </div>
    );
  },
  LISTED_DELETE_PREVIEW_COUNT = 3,
  bulkDeleteConfirmationOptions = function bulkDeleteConfirmationOptions(
    selectedIds: number[],
    orderedNotes: DomainTypes.Note[],
    selectedIdSet: Set<number>,
  ): ConfirmOptions {
    // Name the rows being destroyed, in the order they appear on screen.
    // "Delete 3 selected notes?" asks the collector to trust a count; the
    // First identities prove the selection is the one they meant.
    const selectedNotesToDelete = orderedNotes.filter((note) =>
        selectedIdSet.has(note.id),
      ),
      listedNotes = selectedNotesToDelete.slice(0, LISTED_DELETE_PREVIEW_COUNT),
      remainingCount = selectedNotesToDelete.length - listedNotes.length;

    let titleText, childrenValue;

    if (selectedIds.length === 1) {
      titleText = "";
    } else {
      titleText = "s";
    }

    if (listedNotes.length > 0) {
      childrenValue = (
        <ConfirmNoteList
          listedNotes={listedNotes}
          remainingCount={remainingCount}
        />
      );
    } else {
      childrenValue = undefined;
    }

    return {
      body: "This cannot be undone.",
      children: childrenValue,
      confirmLabel: "Delete",
      title: `Delete ${selectedIds.length} selected note${titleText}?`,
    };
  },
  deleteNoteThumbnail = function deleteNoteThumbnail(
    note: DomainTypes.Note | undefined,
  ): string | undefined {
    if (note) {
      return noteThumbnailPath(note);
    }
    return undefined;
  },
  deleteNoteDetails = function deleteNoteDetails(
    note: DomainTypes.Note | undefined,
  ): string {
    if (note) {
      return noteIdentityDetails(note);
    }
    return "";
  },
  deleteNoteTitle = function deleteNoteTitle(
    note: DomainTypes.Note | undefined,
    noteId: number,
  ): string {
    if (note) {
      return noteDisplayName(note);
    }
    return `note ${noteId}`;
  },
  deleteNoteConfirmationChildren = function deleteNoteConfirmationChildren(
    note: DomainTypes.Note | undefined,
    thumbnail: string | undefined,
    details: string,
  ): ReactNode {
    if (!note) {
      return undefined;
    }

    return (
      <div className="confirm-note">
        {thumbnail && (
          <img
            alt=""
            className="confirm-note-thumb"
            // The note's picture is a convenience in a confirmation; a
            // Missing file should leave the identity text alone rather than
            // A broken-image glyph.
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
            src={thumbnail}
          />
        )}
        <span className="confirm-note-meta">
          {details || "No grade, serial or date recorded."}
        </span>
      </div>
    );
  },
  singleDeleteConfirmationOptions = function singleDeleteConfirmationOptions(
    note: DomainTypes.Note | undefined,
    noteId: number,
  ): ConfirmOptions {
    const thumbnail = deleteNoteThumbnail(note),
      details = deleteNoteDetails(note),
      childrenValue = deleteNoteConfirmationChildren(note, thumbnail, details),
      titleText = deleteNoteTitle(note, noteId);

    return {
      body: "This cannot be undone.",
      // The title names the note; this shows it, so a collector confirms the
      // Object rather than a word three other rows also answer to.
      children: childrenValue,
      confirmLabel: "Delete",
      title: `Delete ${titleText}?`,
    };
  },
  noteDeleteFocusRemoval = function noteDeleteFocusRemoval(
    isFromSlideshow: boolean,
    orderedNotes: DomainTypes.Note[],
    noteId: number,
  ): ReturnType<typeof deleteFocusAfterRemoval> | undefined {
    if (isFromSlideshow) {
      return undefined;
    }
    return deleteFocusAfterRemoval(orderedNotes, [noteId]);
  },
  noteSlideshowLanding = function noteSlideshowLanding(
    isFromSlideshow: boolean,
    slideshowNotes: DomainTypes.Note[],
    noteId: number,
  ): number | undefined {
    if (!isFromSlideshow) {
      return undefined;
    }
    return slideshowLandingNoteId(slideshowNotes, noteId);
  },
  applyLocalNoteRemoval = function applyLocalNoteRemoval(
    noteId: number,
    setNotes: Dispatch<SetStateAction<DomainTypes.Note[]>>,
    setSelectedIds: Dispatch<SetStateAction<number[]>>,
  ): void {
    setNotes((current) => dropNoteAndRenumber(current, noteId));
    setSelectedIds((current) => current.filter((id) => id !== noteId));
  },
  recordSlideshowLanding = function recordSlideshowLanding(
    pendingSlideshowLandingReference: UseTableNoteDeletionOptions["pendingSlideshowLandingRef"],
    {
      fromSlideshow,
      noteId,
      slideshowLanding,
    }: {
      fromSlideshow: boolean;
      noteId: number;
      slideshowLanding: number | undefined;
    },
  ): void {
    if (!fromSlideshow) {
      return;
    }

    // The route-sync effect is the single place that reacts to a route whose
    // Note has left the list, so record the landing intent and let it move the
    // Slideshow on rather than race it with a second route write here.
    pendingSlideshowLandingReference.current = {
      landingId: slideshowLanding ?? undefined,
      removedId: noteId,
    };
  },
  landNoteDeleteFocus = function landNoteDeleteFocus(
    isFromSlideshow: boolean,
    removal: ReturnType<typeof deleteFocusAfterRemoval> | undefined,
    landFocusAfterDelete: UseTableNoteDeletionOptions["landFocusAfterDelete"],
  ): void {
    if (!isFromSlideshow && removal) {
      landFocusAfterDelete(removal);
    }
  },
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
  }: UseTableNoteDeletionOptions) {
    const executeBulkDelete = async function executeBulkDelete(
        selectedIdsToDelete: number[],
        reportWorkStarted?: () => void,
      ): Promise<void> {
        const reportStarted = reportWorkStarted ?? (() => {});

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
            selectedIdsToDelete.map((id) => deleteNote(id, collectionId)),
          );
          // Request the landing focus before the refetch sets the list, so the
          // Request can never be flushed after the render it belongs to.
          landFocusAfterDelete(removal);
          await loadNotes();
          setSelectedIds([]);
        } catch (actionError) {
          // A failed bulk action must not leave a focus request behind for the
          // Next list change to pick up.
          deferredRowFocusNoteIdRef.current = undefined;
          setActionError((actionError as ApiTypes.ApiError).message);
        }
      },
      handleBulkDelete = async function handleBulkDelete(
        reportWorkStarted?: () => void,
      ) {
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
          setActionError((deleteError as ApiTypes.ApiError).message);
          return false;
        }
      },
      doesHandleDeleteNote = async function doesHandleDeleteNote(
        noteId: number,
        { fromSlideshow = false }: { fromSlideshow?: boolean } = {},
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
      ) {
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

interface ConfirmOptions {
  body?: string;
  children?: ReactNode;
  confirmLabel?: string;
  title: string;
}

interface UseTableNoteDeletionOptions {
  collectionId: number | undefined;
  deferredRowFocusNoteIdRef: RefObject<number | undefined>;
  landFocusAfterDelete: (focus: {
    rowNoteId: number | undefined;
    emptiesView: boolean;
  }) => void;
  loadNotes: () => Promise<DomainTypes.Note[]>;
  notes: DomainTypes.Note[];
  orderedNotes: DomainTypes.Note[];
  pendingSlideshowLandingRef: RefObject<
    | {
        removedId: number;
        landingId: number | undefined;
      }
    | undefined
  >;
  requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  selectedIdSet: Set<number>;
  selectedIds: number[];
  setActionError: (message: string) => void;
  setNotes: Dispatch<SetStateAction<DomainTypes.Note[]>>;
  setSelectedIds: Dispatch<SetStateAction<number[]>>;
  slideshowNotes: DomainTypes.Note[];
}

export default useTableNoteDeletion;
