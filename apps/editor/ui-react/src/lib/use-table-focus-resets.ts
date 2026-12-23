import { useEffect, useEffectEvent } from "react";
import type TableFocusGlueTypes from "./use-table-focus-glue.types";

type UseTableFocusGlueOptions = TableFocusGlueTypes["useTableFocusGlueOptions"];

// The table's focus and scroll glue: every effect that decides where the cursor
// Lands after a load, a delete, a create, a slide closes, or a click leaves the
// Rows. Kept in one hook because they share the same refs and run in one order.
const useTableSelectionAndScrollReset =
    function useTableSelectionAndScrollReset({
      allVisibleSelected,
      conditions,
      rowVirtualizer,
      selectAllRef,
      someVisibleSelected,
      sortDirection,
      sortKey,
    }: UseTableFocusGlueOptions): void {
      useEffect(() => {
        if (selectAllRef.current) {
          Reflect.set(
            selectAllRef.current,
            "indeterminate",
            someVisibleSelected && !allVisibleSelected,
          );
        }
      }, [allVisibleSelected, selectAllRef, someVisibleSelected]);

      const scrollTableToTop = useEffectEvent(() => {
        rowVirtualizer.scrollToOffset(0);
      });

      useEffect(() => {
        scrollTableToTop();
      }, [conditions, sortDirection, sortKey]);
    },
  useTableCollectionScrollReset = function useTableCollectionScrollReset({
    collectionId,
    loading,
    resetColumnScroll,
    rowVirtualizer,
    tableScrollRef,
  }: UseTableFocusGlueOptions): void {
    // Switching collections opens a fresh table view at its first fields and
    // First rows, not where the previous collection was left. The notes load
    // Unmounts the scrollers, so a reset issued before the remount is lost —
    // Reset again once the new table has mounted (loading false).
    const resetCollectionScroll = useEffectEvent(() => {
      resetColumnScroll();

      if (tableScrollRef.current) {
        Reflect.set(tableScrollRef.current, "scrollTop", 0);
      }

      rowVirtualizer.scrollToOffset(0);
    });

    useEffect(() => {
      if (loading) {
        return;
      }

      resetCollectionScroll();
    }, [collectionId, loading]);
  },
  useTableOrderResetFocus = function useTableOrderResetFocus({
    clearRowCursor,
    collectionId,
    conditions,
    cursor,
    deferredAnchorFocusRef,
    deferredRowFocusNoteIdRef,
    editorCloseFocusRef,
    lastRowFocusNoteIdRef,
    pendingSlideshowLandingRef,
    sortDirection,
    sortKey,
  }: UseTableFocusGlueOptions): void {
    // A changed filter or sort produces a new row order: drop any keyboard
    // Focus target from the previous order (including a not-yet-landed
    // Virtualized focus) so the next ArrowDown starts at the first row of
    // The new order. The active-row cue belongs to the old order too, and so
    // Do the last-focused-row memory and any focus still waiting on a list
    // Change: they name rows of the old order. A collection switch is a new
    // Order too.
    const clearOrderScopedFocus = useEffectEvent(() => {
      cursor.cancelPendingFocus();
      Reflect.set(deferredRowFocusNoteIdRef, "current", undefined);
      Reflect.set(deferredAnchorFocusRef, "current", false);
      Reflect.set(pendingSlideshowLandingRef, "current", undefined);
      Reflect.set(editorCloseFocusRef, "current", undefined);
      Reflect.set(lastRowFocusNoteIdRef, "current", undefined);
      clearRowCursor();
    });

    useEffect(() => {
      clearOrderScopedFocus();
    }, [collectionId, conditions, sortDirection, sortKey]);
  },
  useTableDeferredFocus = function useTableDeferredFocus({
    deferredAnchorFocusRef,
    deferredRowFocusNoteIdRef,
    focusRowByNoteId,
    focusTableAnchor,
    orderedNotes,
  }: UseTableFocusGlueOptions): void {
    // Land a focus request that was made while the list was still settling.
    // The note is looked up instead of focused at request time because a
    // Create appends it and a delete removes a neighbour, and neither is in
    // The list on the render that started the request.
    // eslint-disable-next-line eslint/max-statements -- Early-return guard adds a statement.
    const landDeferredFocus = useEffectEvent(() => {
      const noteId = deferredRowFocusNoteIdRef.current;

      if (noteId !== undefined) {
        Reflect.set(deferredRowFocusNoteIdRef, "current", undefined);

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
      if (!deferredAnchorFocusRef.current) {
        return;
      }

      Reflect.set(deferredAnchorFocusRef, "current", false);
      focusTableAnchor();
    });

    useEffect(() => {
      landDeferredFocus();
    }, [orderedNotes]);
  },
  useTableFocusResetsModule = {
    useTableCollectionScrollReset,
    useTableDeferredFocus,
    useTableOrderResetFocus,
    useTableSelectionAndScrollReset,
  };

export default useTableFocusResetsModule;
