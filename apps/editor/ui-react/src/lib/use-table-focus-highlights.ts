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
      Reflect.set(pendingHighlightNoteIdsRef, "current", undefined);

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
  ): void {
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
  useTableEditorCloseFocus = function useTableEditorCloseFocus({
    editorCloseFocusRef,
    editorOverlayOpen,
    focusRowByNoteId,
    focusTableAnchor,
    slideshowRouteActive,
  }: UseTableFocusGlueOptions): void {
    const applyEditorCloseFocus = useEffectEvent(() => {
      const request = editorCloseFocusRef.current;

      if (!request) {
        return;
      }

      Reflect.set(editorCloseFocusRef, "current", undefined);

      if (request.noteId === undefined) {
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
  useTableFocusHighlightsModule = {
    useTableEditorCloseFocus,
    useTablePendingHighlightReveal,
    useTableSlideshowFocusRestore,
  };

export default useTableFocusHighlightsModule;
