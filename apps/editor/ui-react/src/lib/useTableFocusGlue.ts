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
  collectionId: number | null;
  conditions: FilterCondition[];
  cursor: FocusCursor;
  deferredAnchorFocusRef: RefObject<boolean>;
  deferredRowFocusNoteIdRef: RefObject<number | null>;
  editorCloseFocusRef: RefObject<{ noteId: number | null } | null>;
  editorOverlayOpen: boolean;
  escapeResumeNoteIdRef: RefObject<number | null>;
  focusRestoreNoteIdRef: RefObject<number | null>;
  focusRowByNoteId: (
    noteId: number,
    options?: { after?: () => void; pinToTop?: boolean },
  ) => void;
  focusTableAnchor: () => void;
  lastRowFocusNoteIdRef: RefObject<number | null>;
  loading: boolean;
  notesCollectionIdRef: RefObject<number | null>;
  orderedNotes: Note[];
  pendingHighlightNoteIdsRef: RefObject<number[] | null>;
  pendingSlideshowLandingRef: RefObject<PendingSlideshowLanding | null>;
  resetColumnScroll: () => void;
  rowVirtualizer: { scrollToOffset: (offset: number) => void };
  rowsPending: boolean;
  selectAllRef: RefObject<HTMLInputElement | null>;
  selectionTabArmedRef: RefObject<boolean>;
  slideshowRouteActive: boolean;
  someVisibleSelected: boolean;
  sortDirection: SortDirection;
  sortKey: string | null;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
  tableScrollRef: RefObject<HTMLElement | null>;
}

// The table's focus and scroll glue: every effect that decides where the cursor
// lands after a load, a delete, a create, a slide closes, or a click leaves the
// rows. Kept in one hook because they share the same refs and run in one order.
export function useTableFocusGlue({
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
  // first rows, not where the previous collection was left. The notes load
  // unmounts the scrollers, so a reset issued before the remount is lost —
  // reset again once the new table has mounted (loading false).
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
  // focus target from the previous order (including a not-yet-landed
  // virtualized focus) so the next ArrowDown starts at the first row of
  // the new order. The active-row cue belongs to the old order too, and so
  // do the last-focused-row memory and any focus still waiting on a list
  // change: they name rows of the old order. A collection switch is a new
  // order too.
  {
    const clearOrderScopedFocus = useEffectEvent(() => {
      cursor.cancelPendingFocus();
      deferredRowFocusNoteIdRef.current = null;
      deferredAnchorFocusRef.current = false;
      pendingSlideshowLandingRef.current = null;
      editorCloseFocusRef.current = null;
      lastRowFocusNoteIdRef.current = null;
      clearRowCursor();
    });

    useEffect(() => {
      clearOrderScopedFocus();
    }, [collectionId, conditions, sortDirection, sortKey]);
  }

  // Land a focus request that was made while the list was still settling.
  // The note is looked up instead of focused at request time because a
  // create appends it and a delete removes a neighbour, and neither is in
  // the list on the render that started the request.
  {
    const landDeferredFocus = useEffectEvent(() => {
      const noteId = deferredRowFocusNoteIdRef.current;

      if (noteId != null) {
        deferredRowFocusNoteIdRef.current = null;

        if (orderedNotes.some((note) => note.id === noteId)) {
          focusRowByNoteId(noteId);
        } else if (orderedNotes.length === 0) {
          // The request named a note that left the view (moved to another
          // collection, fell out of the filter) and took the last row with it:
          // there is no row to land on, so use the anchor rather than <body>.
          focusTableAnchor();
        }
        return;
      }

      // A delete that emptied the view asked for the anchor, but the editor
      // overlay was still mounted (and inert) when it made the request; land it
      // now that the list has settled.
      if (deferredAnchorFocusRef.current) {
        deferredAnchorFocusRef.current = false;
        focusTableAnchor();
      }
    });

    useEffect(() => {
      landDeferredFocus();
    }, [orderedNotes]);

    // Reveal the notes handed over by a move or a create in another collection
    // once this table's own rows have landed. It deliberately runs after the
    // collection-switch reset above: that reset is how the new collection opens
    // at the top, and a reveal issued earlier is undone before its row mounts.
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
            // or moved on again). Drop the hand-off rather than let a later reload
            // in this collection scroll to rows the collector did not just move.
            pendingHighlightNoteIdsRef.current = null;
            return undefined;
          }

          pendingHighlightNoteIdsRef.current = null;

          // Pinning the first moved note to the top shows the whole moved block;
          // scrolling just far enough would stop with the first row at the bottom
          // edge and the rest below it. Near the end of the list the scroller
          // clamps, which still leaves the block in view.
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
        if (!slideshowRouteActive && focusRestoreNoteIdRef.current != null) {
          const noteId = focusRestoreNoteIdRef.current;
          focusRestoreNoteIdRef.current = null;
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

      editorCloseFocusRef.current = null;

      if (request.noteId == null) {
        focusTableAnchor();
      } else {
        focusRowByNoteId(request.noteId);
      }
    });

    useLayoutEffect(() => {
      // The close hand-off waits for the commit that unmounts the overlay
      // (and clears the table's `inert`): a focus call made while `closeEditor`
      // is still running lands in the inert subtree and is refused, which would
      // leave the painted cursor without real focus and swallow the next Space.
      if (editorOverlayOpen || slideshowRouteActive) {
        return;
      }

      applyEditorCloseFocus();
    }, [editorOverlayOpen, slideshowRouteActive]);
  }

  useEffect(() => {
    // Unmounting a focused row fires no blur event: the browser drops focus
    // to <body> and the keyboard cursor would silently die. When focus lands
    // anywhere that is not a table row, drop the active-row cue and its
    // focus memory so the highlight cannot go stale. Focus on <body> (the
    // unmount case) is deliberately ignored here — the row ref callback
    // reclaims focus when the active row remounts.
    function handleFocusIn(event: FocusEvent) {
      if (!(event.target instanceof HTMLElement)) {
        return;
      }

      if (event.target.closest(".table-bulk-bar")) {
        // The selection bar is part of the row's tab cycle: focusing it
        // must keep the row cursor (and the remembered exit target) alive.
        return;
      }

      if (event.target.closest("#app-sidebar")) {
        // The sidebar is opened with "b" from the row cursor. Keep that
        // cursor lit while the rail is on screen; focus moving anywhere else
        // still clears it below.
        return;
      }

      // Any focus move that is not one of the arming actions (a selection
      // change or a keyboard row move) cancels a pending Tab-to-bar jump.
      selectionTabArmedRef.current = false;

      if (event.target !== tableFocusAnchorRef.current) {
        // Any other focus target ends the "resume after Escape" intent.
        escapeResumeNoteIdRef.current = null;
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
    }

    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [
    clearRowCursor,
    escapeResumeNoteIdRef,
    selectionTabArmedRef,
    tableFocusAnchorRef,
  ]);
}
