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

const shouldIgnoreDocumentFocus = function shouldIgnoreDocumentFocus(
    event: LockedDOMFocusEvent,
  ): boolean {
    return (
      !(event.target instanceof Element) ||
      Boolean(event.target.closest("tr.table-row-link")) ||
      Boolean(event.target.closest(".table-find-bar")) ||
      Boolean(event.target.closest("#app-sidebar")) ||
      Boolean(event.target.closest(".table-rail")) ||
      event.target === document.body
    );
  },
  restoreSlideshowRowFocus = function restoreSlideshowRowFocus(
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
  restoreSlideshowCursor = function restoreSlideshowCursor(
    options: UseAllNotesSlideshowRestoreOptions,
  ): undefined | (() => void) {
    const { cursor, notes, previousSlideshowActiveRef, slideshowActive } =
        options,
      wasActive = previousSlideshowActiveRef.current,
      noteId = cursor.lastActiveNoteIdRef.current;
    Reflect.set(previousSlideshowActiveRef, "current", slideshowActive);
    if (
      !wasActive ||
      slideshowActive ||
      noteId === undefined ||
      notes.every((note) => note.id !== noteId)
    ) {
      return undefined;
    }
    return restoreSlideshowRowFocus(cursor, noteId);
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
  // Focus moving out of a row and the table's own chrome drops the painted
  // Cursor. The sidebar keeps it lit while the rail is open, matching the
  // Collection table.
  useAllNotesDocumentFocus = function useAllNotesDocumentFocus({
    cursor,
  }: UseAllNotesDocumentFocusOptions): void {
    const handleDocumentFocusIn = useEffectEvent(
      (event: LockedDOMFocusEvent): void => {
        if (shouldIgnoreDocumentFocus(event)) {
          return;
        }
        cursor.clearRowCursor();
      },
    );

    useEffect(() => {
      document.addEventListener("focusin", handleDocumentFocusIn);
      return (): void => {
        document.removeEventListener("focusin", handleDocumentFocusIn);
      };
    }, []);
  },
  // Returning from the slideshow hands the cursor back to the row that opened
  // It, so Esc lands on the All notes page exactly where it left.
  useAllNotesSlideshowRestore = function useAllNotesSlideshowRestore(
    options: UseAllNotesSlideshowRestoreOptions,
  ): void {
    const { notes, slideshowActive } = options,
      restoreCursorAfterSlideshow = useEffectEvent(
        (): undefined | (() => void) => restoreSlideshowCursor(options),
      );

    useEffect(() => restoreCursorAfterSlideshow(), [notes, slideshowActive]);
  },
  allNotesTableEffectsModule = {
    useAllNotesDocumentFocus,
    useAllNotesSlideshowRestore,
    useAllNotesStaleCursor,
  };

export default allNotesTableEffectsModule;
