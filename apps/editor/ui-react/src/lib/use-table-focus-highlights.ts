import { useEffect, useEffectEvent, useLayoutEffect } from "react";
import type DomainTypes from "../types/domain";
import type TableFocusGlueTypes from "./use-table-focus-glue.types";

type UseTableFocusGlueOptions = TableFocusGlueTypes["useTableFocusGlueOptions"];

const presentHighlightIds = function presentHighlightIds(
    pendingIds: readonly number[],
    orderedNotes: readonly DomainTypes.Note[],
  ): readonly number[] {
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

    return () => {
      cancelAnimationFrame(frameId);
    };
  },
  getPendingHighlightIds = function getPendingHighlightIds(
    options: UseTableFocusGlueOptions,
  ): readonly number[] | undefined {
    if (
      options.loading ||
      options.rowsPending ||
      options.notesCollectionIdRef.current !== options.collectionId
    ) {
      return undefined;
    }
    return options.pendingHighlightNoteIdsRef.current;
  },
  // Pinning the first moved note to the top shows the whole moved block;
  // Scrolling just far enough would stop with the first row at the bottom.
  revealPresentHighlights = function revealPresentHighlights(
    options: UseTableFocusGlueOptions,
    pendingIds: readonly number[],
  ): (() => void) | undefined {
    const presentIds = presentHighlightIds(pendingIds, options.orderedNotes);

    Reflect.set(options.pendingHighlightNoteIdsRef, "current", undefined);
    if (presentIds.length === 0) {
      // The destination settled without these notes (deleted by someone else,
      // Or moved on again). Drop the hand-off rather than let a later reload
      // In this collection scroll to rows the collector did not just move.
      return undefined;
    }
    return focusHighlightedRow(presentIds[0], options.focusRowByNoteId);
  },
  revealPendingHighlightNotes = function revealPendingHighlightNotes(
    options: UseTableFocusGlueOptions,
  ): (() => void) | undefined {
    const pendingIds = getPendingHighlightIds(options);

    if (!pendingIds) {
      return undefined;
    }
    return revealPresentHighlights(options, pendingIds);
  },
  useTablePendingHighlightReveal = function useTablePendingHighlightReveal(
    options: UseTableFocusGlueOptions,
  ): void {
    // Reveal the notes handed over by a move or a create in another collection
    // Once this table's own rows have landed, after the collection-switch reset.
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
  }: UseTableFocusGlueOptions): void {
    const restoreSlideshowFocus = useEffectEvent(() => {
      if (slideshowRouteActive || focusRestoreNoteIdRef.current === undefined) {
        return;
      }

      const noteId = focusRestoreNoteIdRef.current;
      Reflect.set(focusRestoreNoteIdRef, "current", undefined);
      focusRowByNoteId(noteId);
    });

    useEffect(() => {
      restoreSlideshowFocus();
    }, [slideshowRouteActive]);
  },
  applyEditorCloseFocusNow = function applyEditorCloseFocusNow(
    options: UseTableFocusGlueOptions,
  ): void {
    const request = options.editorCloseFocusRef.current;

    if (!request) {
      return;
    }
    Reflect.set(options.editorCloseFocusRef, "current", undefined);

    if (request.noteId === undefined) {
      options.focusTableAnchor();
    } else {
      options.focusRowByNoteId(request.noteId);
    }
  },
  useTableEditorCloseFocus = function useTableEditorCloseFocus(
    options: UseTableFocusGlueOptions,
  ): void {
    const { editorOverlayOpen, slideshowRouteActive } = options,
      applyEditorCloseFocus = useEffectEvent(() => {
        applyEditorCloseFocusNow(options);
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
  useTableFocusHighlightsModule = {
    useTableEditorCloseFocus,
    useTablePendingHighlightReveal,
    useTableSlideshowFocusRestore,
  };

export default useTableFocusHighlightsModule;
