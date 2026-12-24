import { useEffect, useEffectEvent } from "react";
import type TableFocusGlueTypes from "./use-table-focus-glue.types";

type UseTableFocusGlueOptions = TableFocusGlueTypes["useTableFocusGlueOptions"];

// The table's focus and scroll glue: every effect that decides where the cursor
// Lands after a load, a delete, a create, a slide closes, or a click leaves the
// Rows. Kept in one hook because they share the same refs and run in one order.
const useSelectAllIndeterminate = function useSelectAllIndeterminate({
    allVisibleSelected,
    selectAllRef,
    someVisibleSelected,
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
  },
  useTopScrollOnOrderChange = function useTopScrollOnOrderChange({
    conditions,
    rowVirtualizer,
    sortDirection,
    sortKey,
  }: UseTableFocusGlueOptions): void {
    const scrollTableToTop = useEffectEvent(() => {
      rowVirtualizer.scrollToOffset(0);
    });

    useEffect(() => {
      scrollTableToTop();
    }, [conditions, sortDirection, sortKey]);
  },
  useTableSelectionAndScrollReset = function useTableSelectionAndScrollReset(
    options: UseTableFocusGlueOptions,
  ): void {
    useSelectAllIndeterminate(options);
    useTopScrollOnOrderChange(options);
  },
  resetCollectionScroll = function resetCollectionScroll(
    resetColumnScroll: UseTableFocusGlueOptions["resetColumnScroll"],
    rowVirtualizer: UseTableFocusGlueOptions["rowVirtualizer"],
    tableScrollReference: UseTableFocusGlueOptions["tableScrollRef"],
  ): void {
    resetColumnScroll();

    if (tableScrollReference.current) {
      Reflect.set(tableScrollReference.current, "scrollTop", 0);
    }
    rowVirtualizer.scrollToOffset(0);
  },
  useTableCollectionScrollReset = function useTableCollectionScrollReset({
    collectionId,
    loading,
    resetColumnScroll,
    rowVirtualizer,
    tableScrollRef,
  }: UseTableFocusGlueOptions): void {
    // Switching collections opens a fresh table view at its first fields and
    // First rows; reset again once the new table has mounted (loading false).
    const resetCollectionScrollOnLoad = useEffectEvent(() => {
      resetCollectionScroll(resetColumnScroll, rowVirtualizer, tableScrollRef);
    });

    useEffect(() => {
      if (loading) {
        return;
      }
      resetCollectionScrollOnLoad();
    }, [collectionId, loading]);
  },
  clearOrderScopedFocusNow = function clearOrderScopedFocusNow(
    options: UseTableFocusGlueOptions,
  ): void {
    options.cursor.cancelPendingFocus();
    Reflect.set(options.deferredRowFocusNoteIdRef, "current", undefined);
    Reflect.set(options.deferredAnchorFocusRef, "current", false);
    Reflect.set(options.pendingSlideshowLandingRef, "current", undefined);
    Reflect.set(options.editorCloseFocusRef, "current", undefined);
    Reflect.set(options.lastRowFocusNoteIdRef, "current", undefined);
    options.clearRowCursor();
  },
  useTableOrderResetFocus = function useTableOrderResetFocus(
    options: UseTableFocusGlueOptions,
  ): void {
    // A changed filter or sort produces a new row order: drop any keyboard
    // Focus target from the previous order and its cursor memory.
    const clearOrderScopedFocus = useEffectEvent(() => {
      clearOrderScopedFocusNow(options);
    });

    useEffect(() => {
      clearOrderScopedFocus();
    }, [
      options.collectionId,
      options.conditions,
      options.sortDirection,
      options.sortKey,
    ]);
  },
  doesLandDeferredNoteFocus = function doesLandDeferredNoteFocus(
    options: UseTableFocusGlueOptions,
  ): boolean {
    const noteId = options.deferredRowFocusNoteIdRef.current;

    if (noteId === undefined) {
      return false;
    }
    Reflect.set(options.deferredRowFocusNoteIdRef, "current", undefined);

    if (options.orderedNotes.some((note) => note.id === noteId)) {
      options.focusRowByNoteId(noteId);
    } else if (options.orderedNotes.length === 0) {
      // The requested note left the view and took the last row with it:
      // There is no row to land on, so use the anchor rather than <body>.
      options.focusTableAnchor();
    }
    return true;
  },
  landDeferredFocusNow = function landDeferredFocusNow(
    options: UseTableFocusGlueOptions,
  ): void {
    if (
      doesLandDeferredNoteFocus(options) ||
      !options.deferredAnchorFocusRef.current
    ) {
      return;
    }
    Reflect.set(options.deferredAnchorFocusRef, "current", false);
    options.focusTableAnchor();
  },
  useTableDeferredFocus = function useTableDeferredFocus(
    options: UseTableFocusGlueOptions,
  ): void {
    // Land a focus request that was made while the list was still settling.
    const landDeferredFocus = useEffectEvent(() => {
      landDeferredFocusNow(options);
    });

    useEffect(() => {
      landDeferredFocus();
    }, [options.orderedNotes]);
  },
  useTableFocusResetsModule = {
    useTableCollectionScrollReset,
    useTableDeferredFocus,
    useTableOrderResetFocus,
    useTableSelectionAndScrollReset,
  };

export default useTableFocusResetsModule;
