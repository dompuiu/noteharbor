import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
} from "react";
import type DomainTypes from "../types/domain";
import type { PendingSlideshowLanding } from "./use-table-slideshow";

interface FocusCursor {
  cancelPendingFocus: () => void;
}

interface UseTableFocusGlueOptions {
  allVisibleSelected: boolean;
  clearRowCursor: () => void;
  collectionId: number | undefined;
  conditions: DomainTypes.FilterCondition[];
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
  orderedNotes: DomainTypes.Note[];
  pendingHighlightNoteIdsRef: RefObject<number[] | undefined>;
  pendingSlideshowLandingRef: RefObject<PendingSlideshowLanding | undefined>;
  resetColumnScroll: () => void;
  rowVirtualizer: { scrollToOffset: (offset: number) => void };
  rowsPending: boolean;
  selectAllRef: RefObject<HTMLInputElement | null>;
  selectionTabArmedRef: RefObject<boolean>;
  slideshowRouteActive: boolean;
  someVisibleSelected: boolean;
  sortDirection: DomainTypes.SortDirection;
  sortKey: string | undefined;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
  tableScrollRef: RefObject<HTMLElement | null>;
}

interface TableFocusInContext {
  clearRowCursor: () => void;
  escapeResumeNoteIdRef: RefObject<number | undefined>;
  selectionTabArmedRef: RefObject<boolean>;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
}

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
    },
  useTableCollectionScrollReset = function useTableCollectionScrollReset({
    collectionId,
    loading,
    resetColumnScroll,
    rowVirtualizer,
    tableScrollRef,
  }: UseTableFocusGlueOptions) {
    // Switching collections opens a fresh table view at its first fields and
    // First rows, not where the previous collection was left. The notes load
    // Unmounts the scrollers, so a reset issued before the remount is lost —
    // Reset again once the new table has mounted (loading false).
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
  }: UseTableFocusGlueOptions) {
    // A changed filter or sort produces a new row order: drop any keyboard
    // Focus target from the previous order (including a not-yet-landed
    // Virtualized focus) so the next ArrowDown starts at the first row of
    // The new order. The active-row cue belongs to the old order too, and so
    // Do the last-focused-row memory and any focus still waiting on a list
    // Change: they name rows of the old order. A collection switch is a new
    // Order too.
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
  },
  useTableDeferredFocus = function useTableDeferredFocus({
    deferredAnchorFocusRef,
    deferredRowFocusNoteIdRef,
    focusRowByNoteId,
    focusTableAnchor,
    orderedNotes,
  }: UseTableFocusGlueOptions) {
    // Land a focus request that was made while the list was still settling.
    // The note is looked up instead of focused at request time because a
    // Create appends it and a delete removes a neighbour, and neither is in
    // The list on the render that started the request.
    // eslint-disable-next-line eslint/max-statements -- Early-return guard adds a statement.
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
      if (!deferredAnchorFocusRef.current) {
        return;
      }

      deferredAnchorFocusRef.current = false;
      focusTableAnchor();
    });

    useEffect(() => {
      landDeferredFocus();
    }, [orderedNotes]);
  },
  presentHighlightIds = function presentHighlightIds(
    pendingIds: number[],
    orderedNotes: DomainTypes.Note[],
  ): number[] {
    return pendingIds.filter((noteId) =>
      orderedNotes.some((note) => note.id === noteId),
    );
  },
  focusHighlightedRow = function focusHighlightedRow(
    noteId: number,
    focusRowByNoteId: UseTableFocusGlueOptions["focusRowByNoteId"],
  ): () => void {
    const frameId = requestAnimationFrame(() => {
      focusRowByNoteId(noteId, { pinToTop: true });
    });

    return () => cancelAnimationFrame(frameId);
  },
  revealPendingHighlightNotes = function revealPendingHighlightNotes({
    collectionId,
    focusRowByNoteId,
    loading,
    notesCollectionIdRef,
    orderedNotes,
    pendingHighlightNoteIdsRef,
    rowsPending,
  }: UseTableFocusGlueOptions): (() => void) | undefined {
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
      const presentIds = presentHighlightIds(pendingIds, orderedNotes);
      pendingHighlightNoteIdsRef.current = undefined;

      if (presentIds.length === 0) {
        // The destination settled without these notes (deleted by someone else,
        // Or moved on again). Drop the hand-off rather than let a later reload
        // In this collection scroll to rows the collector did not just move.
        return undefined;
      }

      // Pinning the first moved note to the top shows the whole moved block;
      // Scrolling just far enough would stop with the first row at the bottom
      // Edge and the rest below it. Near the end of the list the scroller
      // Clamps, which still leaves the block in view.
      return focusHighlightedRow(presentIds[0], focusRowByNoteId);
    }
  },
  useTablePendingHighlightReveal = function useTablePendingHighlightReveal(
    options: UseTableFocusGlueOptions,
  ) {
    // Reveal the notes handed over by a move or a create in another collection
    // Once this table's own rows have landed. It deliberately runs after the
    // Collection-switch reset above: that reset is how the new collection opens
    // At the top, and a reveal issued earlier is undone before its row mounts.
    const revealHandedOverNotes = useEffectEvent(() =>
      revealPendingHighlightNotes(options),
    );

    useEffect(
      () => revealHandedOverNotes(),
      [
        options.collectionId,
        options.loading,
        options.orderedNotes,
        options.rowsPending,
      ],
    );
  },
  useTableSlideshowFocusRestore = function useTableSlideshowFocusRestore({
    focusRestoreNoteIdRef,
    focusRowByNoteId,
    slideshowRouteActive,
  }: UseTableFocusGlueOptions) {
    const restoreSlideshowFocus = useEffectEvent(() => {
      if (slideshowRouteActive || focusRestoreNoteIdRef.current == undefined) {
        return;
      }

      const noteId = focusRestoreNoteIdRef.current;
      focusRestoreNoteIdRef.current = undefined;
      focusRowByNoteId(noteId);
    });

    useEffect(() => {
      restoreSlideshowFocus();
    }, [slideshowRouteActive]);
  },
  useTableEditorCloseFocus = function useTableEditorCloseFocus({
    editorCloseFocusRef,
    editorOverlayOpen,
    focusRowByNoteId,
    focusTableAnchor,
    slideshowRouteActive,
  }: UseTableFocusGlueOptions) {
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
  },
  isExemptFocusTarget = function isExemptFocusTarget(
    target: HTMLElement,
  ): boolean {
    return Boolean(
      target.closest(".table-bulk-bar") || target.closest("#app-sidebar"),
    );
  },
  shouldKeepRowCursor = function shouldKeepRowCursor(
    event: FocusEvent,
    target: HTMLElement,
  ): boolean {
    return (
      Boolean(target.closest("tr.table-row-link")) ||
      document.activeElement === document.body ||
      event.target === document.body
    );
  },
  handleTableFocusIn = function handleTableFocusIn(
    event: FocusEvent,
    context: TableFocusInContext,
  ): void {
    if (!(event.target instanceof HTMLElement)) {
      return;
    }

    if (isExemptFocusTarget(event.target)) {
      // The selection bar and the sidebar are part of the row's tab cycle:
      // Focusing them must keep the row cursor and its exit target alive.
      return;
    }

    // Any focus move that is not one of the arming actions (a selection
    // Change or a keyboard row move) cancels a pending Tab-to-bar jump.
    context.selectionTabArmedRef.current = false;

    if (event.target !== context.tableFocusAnchorRef.current) {
      // Any other focus target ends the "resume after Escape" intent.
      context.escapeResumeNoteIdRef.current = undefined;
    }

    if (shouldKeepRowCursor(event, event.target)) {
      return;
    }

    context.clearRowCursor();
  },
  useTableFocusInReset = function useTableFocusInReset({
    clearRowCursor,
    escapeResumeNoteIdRef,
    selectionTabArmedRef,
    tableFocusAnchorRef,
  }: UseTableFocusGlueOptions) {
    useEffect(() => {
      // Unmounting a focused row fires no blur event: the browser drops focus
      // To <body> and the keyboard cursor would silently die. When focus lands
      // Anywhere that is not a table row, drop the active-row cue and its
      // Focus memory so the highlight cannot go stale. Focus on <body> (the
      // Unmount case) is deliberately ignored here — the row ref callback
      // Reclaims focus when the active row remounts.
      const handleFocusIn = function handleFocusIn(event: FocusEvent) {
        handleTableFocusIn(event, {
          clearRowCursor,
          escapeResumeNoteIdRef,
          selectionTabArmedRef,
          tableFocusAnchorRef,
        });
      };

      document.addEventListener("focusin", handleFocusIn);
      return () => document.removeEventListener("focusin", handleFocusIn);
    }, [
      clearRowCursor,
      escapeResumeNoteIdRef,
      selectionTabArmedRef,
      tableFocusAnchorRef,
    ]);
  },
  useTableFocusGlue = function useTableFocusGlue(
    options: UseTableFocusGlueOptions,
  ): void {
    useTableSelectionAndScrollReset(options);
    useTableCollectionScrollReset(options);
    useTableOrderResetFocus(options);
    useTableDeferredFocus(options);
    useTablePendingHighlightReveal(options);
    useTableSlideshowFocusRestore(options);
    useTableEditorCloseFocus(options);
    useTableFocusInReset(options);
  };

export default useTableFocusGlue;
