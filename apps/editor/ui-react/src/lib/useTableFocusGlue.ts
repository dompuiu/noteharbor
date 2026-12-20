import { useEffect, useEffectEvent, useLayoutEffect } from "react";
import type { RefObject } from "react";
import type { FilterCondition, Note, SortDirection } from "../types/domain";
import type { PendingSlideshowLanding } from "./useTableSlideshow";

interface FocusCursor {
  cancelPendingFocus: () => void;
}

interface UseTableFocusGlueOptions {
  allVisibleSelected: boolean;
  clearRowCursor: () => void;
  collectionId: number | undefined;
  conditions: FilterCondition[];
  cursor: FocusCursor;
  deferredAnchorFocusRef: RefObject<boolean>;
  deferredRowFocusNoteIdRef: RefObject<number | undefined>;
  editorCloseFocusRef: RefObject<{ noteId: number | undefined } | undefined>;
  editorOverlayOpen: boolean;
  escapeResumeNoteIdRef: RefObject<number | undefined>;
  focusRestoreNoteIdRef: RefObject<number | undefined>;
  focusRowByNoteId: (
    noteId: number,
    options?: { after?: () => void; pinToTop?: boolean },
  ) => void;
  focusTableAnchor: () => void;
  lastRowFocusNoteIdRef: RefObject<number | undefined>;
  loading: boolean;
  notesCollectionIdRef: RefObject<number | undefined>;
  orderedNotes: Note[];
  pendingHighlightNoteIdsRef: RefObject<number[] | undefined>;
  pendingSlideshowLandingRef: RefObject<PendingSlideshowLanding | undefined>;
  resetColumnScroll: () => void;
  rowVirtualizer: { scrollToOffset: (offset: number) => void };
  rowsPending: boolean;
  selectAllRef: RefObject<HTMLInputElement | null>;
  selectionTabArmedRef: RefObject<boolean>;
  slideshowRouteActive: boolean;
  someVisibleSelected: boolean;
  sortDirection: SortDirection;
  sortKey: string | undefined;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
  tableScrollRef: RefObject<HTMLElement | null>;
}

// The table's focus and scroll glue: every effect that decides where the cursor
// Lands after a load, a delete, a create, a slide closes, or a click leaves the
// Rows. Kept in one hook because they share the same refs and run in one order.
export const useTableFocusGlue = function useTableFocusGlue({
  allVisibleSelected,
  clearRowCursor,
  collectionId,
  conditions,
  cursor,
  deferredAnchorFocusRef,
  deferredRowFocusNoteIdRef,
  editorCloseFocusRef,
  editorOverlayOpen,
  escapeResumeNoteIdRef,
  focusRestoreNoteIdRef,
  focusRowByNoteId,
  focusTableAnchor,
  lastRowFocusNoteIdRef,
  loading,
  notesCollectionIdRef,
  orderedNotes,
  pendingHighlightNoteIdsRef,
  pendingSlideshowLandingRef,
  resetColumnScroll,
  rowVirtualizer,
  rowsPending,
  selectAllRef,
  selectionTabArmedRef,
  slideshowRouteActive,
  someVisibleSelected,
  sortDirection,
  sortKey,
  tableFocusAnchorRef,
  tableScrollRef,
}: UseTableFocusGlueOptions) {
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate =
        someVisibleSelected && !allVisibleSelected;
    }
  }, [allVisibleSelected, selectAllRef, someVisibleSelected]);

  const scrollTableToTop = useEffectEvent(() => {
    rowVirtualizer.scrollToOffset(0);
  });

  useEffect(() => {
    scrollTableToTop();
  }, [conditions, sortDirection, sortKey]);

  // Switching collections opens a fresh table view at its first fields and
  // First rows, not where the previous collection was left. The notes load
  // Unmounts the scrollers, so a reset issued before the remount is lost —
  // Reset again once the new table has mounted (loading false).
  {
    const resetCollectionScroll = useEffectEvent(() => {
      resetColumnScroll();

      if (tableScrollRef.current) {
        tableScrollRef.current.scrollTop = 0;
      }

      rowVirtualizer.scrollToOffset(0);
    });

    useEffect(() => {
      if (loading) {
        return;
      }

      resetCollectionScroll();
    }, [collectionId, loading]);
  }

  // A changed filter or sort produces a new row order: drop any keyboard
  // Focus target from the previous order (including a not-yet-landed
  // Virtualized focus) so the next ArrowDown starts at the first row of
  // The new order. The active-row cue belongs to the old order too, and so
  // Do the last-focused-row memory and any focus still waiting on a list
  // Change: they name rows of the old order. A collection switch is a new
  // Order too.
  {
    const clearOrderScopedFocus = useEffectEvent(() => {
      cursor.cancelPendingFocus();
      deferredRowFocusNoteIdRef.current = undefined;
      deferredAnchorFocusRef.current = false;
      pendingSlideshowLandingRef.current = undefined;
      editorCloseFocusRef.current = undefined;
      lastRowFocusNoteIdRef.current = undefined;
      clearRowCursor();
    });

    useEffect(() => {
      clearOrderScopedFocus();
    }, [collectionId, conditions, sortDirection, sortKey]);
  }

  // Land a focus request that was made while the list was still settling.
  // The note is looked up instead of focused at request time because a
  // Create appends it and a delete removes a neighbour, and neither is in
  // The list on the render that started the request.
  {
    const landDeferredFocus = useEffectEvent(() => {
      const noteId = deferredRowFocusNoteIdRef.current;

      if (noteId != undefined) {
        deferredRowFocusNoteIdRef.current = undefined;

        if (orderedNotes.some((note) => note.id === noteId)) {
          focusRowByNoteId(noteId);
        } else if (orderedNotes.length === 0) {
          // The request named a note that left the view (moved to another
          // Collection, fell out of the filter) and took the last row with it:
          // There is no row to land on, so use the anchor rather than <body>.
          focusTableAnchor();
        }
        return;
      }

      // A delete that emptied the view asked for the anchor, but the editor
      // Overlay was still mounted (and inert) when it made the request; land it
      // Now that the list has settled.
      if (deferredAnchorFocusRef.current) {
        deferredAnchorFocusRef.current = false;
        focusTableAnchor();
      }
    });

    useEffect(() => {
      landDeferredFocus();
    }, [orderedNotes]);

    // Reveal the notes handed over by a move or a create in another collection
    // Once this table's own rows have landed. It deliberately runs after the
    // Collection-switch reset above: that reset is how the new collection opens
    // At the top, and a reveal issued earlier is undone before its row mounts.
    {
      const revealHandedOverNotes = useEffectEvent(() => {
        const pendingIds = pendingHighlightNoteIdsRef.current;

        if (
          !pendingIds ||
          loading ||
          rowsPending ||
          notesCollectionIdRef.current !== collectionId
        ) {
          return undefined;
        }

        {
          const presentIds = pendingIds.filter((noteId) =>
            orderedNotes.some((note) => note.id === noteId),
          );

          if (presentIds.length === 0) {
            // The destination settled without these notes (deleted by someone else,
            // Or moved on again). Drop the hand-off rather than let a later reload
            // In this collection scroll to rows the collector did not just move.
            pendingHighlightNoteIdsRef.current = undefined;
            return undefined;
          }

          pendingHighlightNoteIdsRef.current = undefined;

          // Pinning the first moved note to the top shows the whole moved block;
          // Scrolling just far enough would stop with the first row at the bottom
          // Edge and the rest below it. Near the end of the list the scroller
          // Clamps, which still leaves the block in view.
          {
            const frameId = window.requestAnimationFrame(() => {
              focusRowByNoteId(presentIds[0], { pinToTop: true });
            });

            return () => window.cancelAnimationFrame(frameId);
          }
        }
      });

      useEffect(
        () => revealHandedOverNotes(),
        [collectionId, loading, orderedNotes, rowsPending],
      );
    }

    {
      const restoreSlideshowFocus = useEffectEvent(() => {
        if (
          !slideshowRouteActive &&
          focusRestoreNoteIdRef.current != undefined
        ) {
          const noteId = focusRestoreNoteIdRef.current;
          focusRestoreNoteIdRef.current = undefined;
          focusRowByNoteId(noteId);
        }
      });

      useEffect(() => {
        restoreSlideshowFocus();
      }, [slideshowRouteActive]);
    }
  }

  {
    const applyEditorCloseFocus = useEffectEvent(() => {
      const request = editorCloseFocusRef.current;

      if (!request) {
        return;
      }

      editorCloseFocusRef.current = undefined;

      if (request.noteId == undefined) {
        focusTableAnchor();
      } else {
        focusRowByNoteId(request.noteId);
      }
    });

    useLayoutEffect(() => {
      // The close hand-off waits for the commit that unmounts the overlay
      // (and clears the table's `inert`): a focus call made while `closeEditor`
      // Is still running lands in the inert subtree and is refused, which would
      // Leave the painted cursor without real focus and swallow the next Space.
      if (editorOverlayOpen || slideshowRouteActive) {
        return;
      }

      applyEditorCloseFocus();
    }, [editorOverlayOpen, slideshowRouteActive]);
  }

  useEffect(() => {
    // Unmounting a focused row fires no blur event: the browser drops focus
    // To <body> and the keyboard cursor would silently die. When focus lands
    // Anywhere that is not a table row, drop the active-row cue and its
    // Focus memory so the highlight cannot go stale. Focus on <body> (the
    // Unmount case) is deliberately ignored here — the row ref callback
    // Reclaims focus when the active row remounts.
    const handleFocusIn = function handleFocusIn(event: FocusEvent) {
      if (!(event.target instanceof HTMLElement)) {
        return;
      }

      if (event.target.closest(".table-bulk-bar")) {
        // The selection bar is part of the row's tab cycle: focusing it
        // Must keep the row cursor (and the remembered exit target) alive.
        return;
      }

      if (event.target.closest("#app-sidebar")) {
        // The sidebar is opened with "b" from the row cursor. Keep that
        // Cursor lit while the rail is on screen; focus moving anywhere else
        // Still clears it below.
        return;
      }

      // Any focus move that is not one of the arming actions (a selection
      // Change or a keyboard row move) cancels a pending Tab-to-bar jump.
      selectionTabArmedRef.current = false;

      if (event.target !== tableFocusAnchorRef.current) {
        // Any other focus target ends the "resume after Escape" intent.
        escapeResumeNoteIdRef.current = undefined;
      }

      if (event.target.closest("tr.table-row-link")) {
        return;
      }

      if (
        document.activeElement === document.body ||
        event.target === document.body
      ) {
        return;
      }

      clearRowCursor();
    };

    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [
    clearRowCursor,
    escapeResumeNoteIdRef,
    selectionTabArmedRef,
    tableFocusAnchorRef,
  ]);
};
