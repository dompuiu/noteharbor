import { useInsertionEffect, useRef } from "react";
import type AllNotesTableTypes from "./all-notes-table.types";
import type DomainTypes from "../types/domain";

interface RowHandlersImpl {
  readonly onApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly onOpenNote: (noteId: number) => void;
  readonly onRowClick: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLElement>,
  ) => void;
  readonly onRowElement: (
    noteId: number,
    element: LockedHTMLElement | null,
  ) => void;
  readonly onRowFocus: (note: DomainTypes.Note) => void;
  readonly onRowKeyDown: (
    note: DomainTypes.Note,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ) => void;
}

interface RowHandlers {
  readonly onActionsRef: () => void;
  readonly onApplyTagFilter: RowHandlersImpl["onApplyTagFilter"];
  readonly onCopyNote: () => void;
  readonly onDeleteNote: () => void;
  readonly onEditNote: () => void;
  readonly onInsertNoteAfter: () => void;
  readonly onMoveNote: () => void;
  readonly onOpenNote: RowHandlersImpl["onOpenNote"];
  readonly onReorderNote: () => void;
  readonly onRowBlur: () => void;
  readonly onRowClick: RowHandlersImpl["onRowClick"];
  readonly onRowElement: RowHandlersImpl["onRowElement"];
  readonly onRowFocus: RowHandlersImpl["onRowFocus"];
  readonly onRowKeyDown: RowHandlersImpl["onRowKeyDown"];
  readonly onRowMouseDown: () => void;
  readonly onRowMouseUp: () => void;
  readonly onThumbElement: () => void;
  readonly onThumbEnter: () => void;
  readonly onThumbLeave: () => void;
  readonly onToggleSelection: () => void;
}

interface UseAllNotesRowHandlersOptions {
  readonly cursor: AllNotesTableTypes["TableCursor"];
  readonly notes: readonly DomainTypes.Note[];
  readonly onApplyTagFilter: AllNotesTableTypes["AllNotesTableProperties"]["onApplyTagFilter"];
  readonly onOpenNote: (note: DomainTypes.Note) => void;
}

const noop = function noop(): void {},
  isInteractiveTarget = function isInteractiveTarget(
    target: LockedEventTarget | undefined,
  ): boolean {
    return Boolean(
      target instanceof Element &&
      target.closest("a, button, select, input, label, textarea"),
    );
  },
  useAllNotesRowHandlers = function useAllNotesRowHandlers({
    cursor,
    notes,
    onApplyTagFilter,
    onOpenNote,
  }: UseAllNotesRowHandlersOptions): RowHandlers {
    const rowHandlerImplReference = useRef<RowHandlersImpl | undefined>(
        undefined,
      ),
      openNote = function openNote(note: DomainTypes.Note): void {
        cursor.markActiveNote(note.id);
        onOpenNote(note);
      },
      openNoteById = function openNoteById(noteId: number): void {
        const note = notes.find((entry) => entry.id === noteId);
        if (note) {
          openNote(note);
        }
      };

    // Callback refs attach during layout, before any parent layout effect runs,
    // So mirror the handlers during mutation to be ready for the first rows.
    useInsertionEffect((): void => {
      rowHandlerImplReference.current = {
        onApplyTagFilter,
        onOpenNote: openNoteById,
        onRowClick: (
          note: DomainTypes.Note,
          event: LockedReactMouseEvent<LockedHTMLElement>,
        ): void => {
          if (isInteractiveTarget(event.target)) {
            return;
          }

          openNote(note);
        },
        onRowElement: cursor.registerRowElement,
        onRowFocus: (note: DomainTypes.Note): void => {
          cursor.markActiveNote(note.id);
        },
        onRowKeyDown: (
          note: DomainTypes.Note,
          event: LockedReactKeyboardEvent<LockedHTMLElement>,
        ): void => {
          if (event.target !== event.currentTarget || event.key !== "Enter") {
            return;
          }

          event.preventDefault();
          openNote(note);
        },
      };
    });

    // One stable handlers object keeps the memoized rows from re-rendering when
    // Only find or the cursor changed; every member reads the latest render
    // Through the ref above.
    {
      const rowHandlers: RowHandlers = {
        onActionsRef: noop,
        onApplyTagFilter: (tagName, options) =>
          rowHandlerImplReference.current?.onApplyTagFilter(tagName, options),
        onCopyNote: noop,
        onDeleteNote: noop,
        onEditNote: noop,
        onInsertNoteAfter: noop,
        onMoveNote: noop,
        onOpenNote: (noteId) =>
          rowHandlerImplReference.current?.onOpenNote(noteId),
        onReorderNote: noop,
        onRowBlur: noop,
        onRowClick: (note, event) =>
          rowHandlerImplReference.current?.onRowClick(note, event),
        onRowElement: (noteId, element) =>
          rowHandlerImplReference.current?.onRowElement(noteId, element),
        onRowFocus: (note) => rowHandlerImplReference.current?.onRowFocus(note),
        onRowKeyDown: (note, event) =>
          rowHandlerImplReference.current?.onRowKeyDown(note, event),
        onRowMouseDown: noop,
        onRowMouseUp: noop,
        onThumbElement: noop,
        onThumbEnter: noop,
        onThumbLeave: noop,
        onToggleSelection: noop,
      };

      return rowHandlers;
    }
  };

export default useAllNotesRowHandlers;
