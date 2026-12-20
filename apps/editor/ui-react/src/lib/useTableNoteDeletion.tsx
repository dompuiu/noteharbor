import type { Dispatch, ReactNode, RefObject, SetStateAction } from "react";
import { copyTextToClipboard, formatNoteAsTsvRow } from "./noteClipboard";
import {
  deleteFocusAfterRemoval,
  dropNoteAndRenumber,
  noteDisplayName,
  noteIdentityDetails,
  slideshowLandingNoteId,
} from "./noteRows";
import type { ApiError } from "../types/api";
import type { Note } from "../types/domain";
import { deleteNote } from "./api";
import { noteThumbnailPath } from "./tableCells";

let LISTED_DELETE_PREVIEW_COUNT = 3;

// Row and bulk deletion, plus the copy that shares the row menu with them. The
// Two paths land focus the same way and repaint from the server when the write
// Asks for it.
export const useTableNoteDeletion = function useTableNoteDeletion({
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
  const handleBulkDelete = async function handleBulkDelete(
      reportWorkStarted?: () => void,
    ) {
      if (selectedIds.length === 0) {
        return;
      }

      setActionError("");

      try {
        // Name the rows being destroyed, in the order they appear on screen.
        // "Delete 3 selected notes?" asks the collector to trust a count; the
        // First identities prove the selection is the one they meant.
        const selectedNotesToDelete = orderedNotes.filter((note) =>
            selectedIdSet.has(note.id),
          ),
          listedNotes = selectedNotesToDelete.slice(
            0,
            LISTED_DELETE_PREVIEW_COUNT,
          ),
          remainingCount = selectedNotesToDelete.length - listedNotes.length;
        let confirmed, titleText, childrenValue;

        if (selectedIds.length === 1) {
          titleText = "";
        } else {
          titleText = "s";
        }

        if (listedNotes.length > 0) {
          childrenValue = (
            <div className="confirm-note-list">
              <ul>
                {listedNotes.map((note) => (
                  <li key={note.id}>
                    <span className="confirm-note-name">
                      {noteDisplayName(note)}
                    </span>
                    <span className="confirm-note-sub">
                      {noteIdentityDetails(note)}
                    </span>
                  </li>
                ))}
              </ul>
              {remainingCount > 0 && (
                <p className="confirm-note-more">and {remainingCount} more</p>
              )}
            </div>
          );
        } else {
          childrenValue = undefined;
        }
        confirmed = await requestConfirmation({
          body: "This cannot be undone.",
          children: childrenValue,
          confirmLabel: "Delete",
          title: `Delete ${selectedIds.length} selected note${titleText}?`,
        });

        if (!confirmed) {
          return;
        }

        // From here the rows are going away, so the bar may say it is working.
        reportWorkStarted?.();

        // Land the cursor where the selection started: the row that takes
        // The topmost deleted slot, or the new last row when the selection
        // Ran to the end.
        {
          const removal = deleteFocusAfterRemoval(orderedNotes, selectedIds);

          await Promise.all(
            selectedIds.map((id) => deleteNote(id, collectionId)),
          );
          // Request the landing focus before the refetch sets the list, so the
          // Request can never be flushed after the render it belongs to.
          landFocusAfterDelete(removal);
        }
        await loadNotes();
        setSelectedIds([]);
      } catch (actionError) {
        // A failed bulk action must not leave a focus request behind for the
        // Next list change to pick up.
        deferredRowFocusNoteIdRef.current = undefined;
        setActionError((actionError as ApiError).message);
      }
    },
    handleDeleteNote = async function handleDeleteNote(
      noteId: number,
      { fromSlideshow = false }: { fromSlideshow?: boolean } = {},
    ): Promise<boolean> {
      const note =
        notes.find((entry) => entry.id === noteId) ??
        slideshowNotes.find((entry) => entry.id === noteId) ??
        undefined;
      // The row model carries this for every note in the painted list, but a
      // Delete opened from the slideshow can name a note a filter has hidden
      // From the table, so the confirmation asks the shared derivation.
      let thumbnail, details, confirmed, titleText, childrenValue;
      if (note) {
        thumbnail = noteThumbnailPath(note);
      } else {
        thumbnail = undefined;
      }

      if (note) {
        details = noteIdentityDetails(note);
      } else {
        details = "";
      }

      if (note) {
        titleText = noteDisplayName(note);
      } else {
        titleText = `note ${noteId}`;
      }

      if (note) {
        childrenValue = (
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
      } else {
        childrenValue = undefined;
      }
      confirmed = await requestConfirmation({
        body: "This cannot be undone.",
        // The title names the note; this shows it, so a collector confirms the
        // Object rather than a word three other rows also answer to.
        children: childrenValue,
        confirmLabel: "Delete",
        title: `Delete ${titleText}?`,
      });

      if (!confirmed) {
        return false;
      }

      setActionError("");

      // Work out where the screen lands before the note leaves the list: for the
      // Table, the row that slips into the deleted note's slot (or the new last
      // Row when the deleted note was last); for the slideshow, the note that
      // Takes its place.
      {
        let removal, slideshowLanding;
        if (fromSlideshow) {
          removal = undefined;
        } else {
          removal = deleteFocusAfterRemoval(orderedNotes, [noteId]);
        }

        if (fromSlideshow) {
          slideshowLanding = slideshowLandingNoteId(slideshowNotes, noteId);
        } else {
          slideshowLanding = undefined;
        }

        try {
          await deleteNote(noteId, collectionId);

          if (fromSlideshow) {
            // The route-sync effect is the single place that reacts to a route
            // Whose note has left the list, so record the landing intent and let
            // It move the slideshow on rather than race it with a second route
            // Write here.
            pendingSlideshowLandingRef.current = {
              landingId: slideshowLanding ?? undefined,
              removedId: noteId,
            };
          }

          setNotes((current) => dropNoteAndRenumber(current, noteId));
          setSelectedIds((current) => current.filter((id) => id !== noteId));

          if (!fromSlideshow && removal) {
            landFocusAfterDelete(removal);
          }

          return true;
        } catch (deleteError) {
          setActionError((deleteError as ApiError).message);
          return false;
        }
      }
    },
    handleCopyNoteDetails = async function handleCopyNoteDetails(note: Note) {
      try {
        await copyTextToClipboard(formatNoteAsTsvRow(note));
        setActionError("");
      } catch {
        setActionError("Could not copy note details to clipboard.");
      }
    };

  return { handleBulkDelete, handleCopyNoteDetails, handleDeleteNote };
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
  loadNotes: () => Promise<Note[]>;
  notes: Note[];
  orderedNotes: Note[];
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
  setNotes: Dispatch<SetStateAction<Note[]>>;
  setSelectedIds: Dispatch<SetStateAction<number[]>>;
  slideshowNotes: Note[];
}
