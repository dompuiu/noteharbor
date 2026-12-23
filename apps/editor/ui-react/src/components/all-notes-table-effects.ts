import { useEffect, useEffectEvent } from "react";
import type AllNotesTableTypes from "./all-notes-table.types";
import type DomainTypes from "../types/domain";

type TableCursor = AllNotesTableTypes["TableCursor"];

interface UseAllNotesStaleCursorOptions {
  readonly cursor: TableCursor;
  readonly paintedConditions: readonly DomainTypes.FilterCondition[];
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly visibleColumnKeys: readonly string[];
}

interface UseAllNotesDocumentFocusOptions {
  readonly cursor: TableCursor;
}

interface UseAllNotesSlideshowRestoreOptions {
  readonly cursor: TableCursor;
  readonly notes: readonly DomainTypes.Note[];
  readonly previousSlideshowActiveRef: LockedReferenceObject<boolean>;
  readonly slideshowActive: boolean;
}

const restoreSlideshowRowFocus = function restoreSlideshowRowFocus(
    cursor: TableCursor,
    noteId: number,
  ): () => void {
    const frameId = requestAnimationFrame(() => {
      cursor.focusRowByNoteId(noteId);
    });
    return () => {
      cancelAnimationFrame(frameId);
    };
  },
  useAllNotesStaleCursor = function useAllNotesStaleCursor({
    cursor,
    paintedConditions,
    sortDirection,
    sortKey,
    visibleColumnKeys,
  }: UseAllNotesStaleCursorOptions): void {
    const resetStaleCursor = useEffectEvent(() => {
      cursor.cancelPendingFocus();
      cursor.clearRowCursor();
    });

    useEffect(() => {
      // A filter, sort or column change produces a new row order: drop a
      // Not-yet-landed virtualized focus so the next arrow starts from the new
      // First row. The painted conditions land with the rows they mark.
      resetStaleCursor();
    }, [paintedConditions, sortDirection, sortKey, visibleColumnKeys]);
  },
  useAllNotesDocumentFocus = function useAllNotesDocumentFocus({
    cursor,
  }: UseAllNotesDocumentFocusOptions): void {
    const handleDocumentFocusIn = useEffectEvent(
      (event: LockedDOMFocusEvent) => {
        if (
          !(event.target instanceof Element) ||
          event.target.closest("tr.table-row-link") ||
          event.target.closest(".table-find-bar") ||
          event.target.closest("#app-sidebar") ||
          event.target.closest(".table-rail") ||
          event.target === document.body
        ) {
          return;
        }

        cursor.clearRowCursor();
      },
    );

    useEffect(() => {
      // Focus moving out of a row and the table's own chrome drops the painted
      // Cursor. The sidebar keeps it lit while the rail is open, matching the
      // Collection table.
      document.addEventListener("focusin", handleDocumentFocusIn);
      return (): void => {
        document.removeEventListener("focusin", handleDocumentFocusIn);
      };
    }, []);
  },
  useAllNotesSlideshowRestore = function useAllNotesSlideshowRestore({
    cursor,
    notes,
    previousSlideshowActiveRef,
    slideshowActive,
  }: UseAllNotesSlideshowRestoreOptions): void {
    const restoreCursorAfterSlideshow = useEffectEvent(() => {
      const wasActive = previousSlideshowActiveRef.current;
      Reflect.set(previousSlideshowActiveRef, "current", slideshowActive);

      if (!wasActive || slideshowActive) {
        return (): void => {};
      }

      {
        const noteId = cursor.lastActiveNoteIdRef.current;

        if (noteId === undefined || notes.every((note) => note.id !== noteId)) {
          return (): void => {};
        }

        return restoreSlideshowRowFocus(cursor, noteId);
      }
    });

    useEffect(
      // Returning from the slideshow hands the cursor back to the row that
      // Opened it, so Esc lands on the All notes page exactly where it left.
      () => restoreCursorAfterSlideshow(),
      [notes, slideshowActive],
    );
  },
  allNotesTableEffectsModule = {
    useAllNotesDocumentFocus,
    useAllNotesSlideshowRestore,
    useAllNotesStaleCursor,
  };

export default allNotesTableEffectsModule;
