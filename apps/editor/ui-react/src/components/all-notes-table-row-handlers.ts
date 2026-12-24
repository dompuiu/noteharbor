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

type NoopRowHandlers = Pick<
  RowHandlers,
  | "onActionsRef"
  | "onCopyNote"
  | "onDeleteNote"
  | "onEditNote"
  | "onInsertNoteAfter"
  | "onMoveNote"
  | "onReorderNote"
  | "onRowBlur"
  | "onRowMouseDown"
  | "onRowMouseUp"
  | "onThumbElement"
  | "onThumbEnter"
  | "onThumbLeave"
  | "onToggleSelection"
>;

const noop = function noop(): void {},
  isInteractiveTarget = function isInteractiveTarget(
    target: LockedEventTarget | undefined,
  ): boolean {
    return Boolean(
      target instanceof Element &&
      target.closest("a, button, select, input, label, textarea"),
    );
  },
  createOpenNoteByIdHandler = function createOpenNoteByIdHandler(
    options: UseAllNotesRowHandlersOptions,
    openNote: (note: DomainTypes.Note) => void,
  ): RowHandlersImpl["onOpenNote"] {
    return function handleOpenNoteById(noteId: number): void {
      const note = options.notes.find((entry) => entry.id === noteId);
      if (note) {
        openNote(note);
      }
    };
  },
  createRowClickHandler = function createRowClickHandler(
    openNote: (note: DomainTypes.Note) => void,
  ): RowHandlersImpl["onRowClick"] {
    return function handleRowClick(
      note: DomainTypes.Note,
      event: LockedReactMouseEvent<LockedHTMLElement>,
    ): void {
      if (isInteractiveTarget(event.target)) {
        return;
      }

      openNote(note);
    };
  },
  createRowKeyDownHandler = function createRowKeyDownHandler(
    openNote: (note: DomainTypes.Note) => void,
  ): RowHandlersImpl["onRowKeyDown"] {
    return function handleRowKeyDown(
      note: DomainTypes.Note,
      event: LockedReactKeyboardEvent<LockedHTMLElement>,
    ): void {
      if (event.target !== event.currentTarget || event.key !== "Enter") {
        return;
      }

      event.preventDefault();
      openNote(note);
    };
  },
  createRowHandlersImpl = function createRowHandlersImpl(
    options: UseAllNotesRowHandlersOptions,
  ): RowHandlersImpl {
    const { cursor } = options,
      openNote = function openNote(note: DomainTypes.Note): void {
        cursor.markActiveNote(note.id);
        options.onOpenNote(note);
      };
    return {
      onApplyTagFilter: options.onApplyTagFilter,
      onOpenNote: createOpenNoteByIdHandler(options, openNote),
      onRowClick: createRowClickHandler(openNote),
      onRowElement: cursor.registerRowElement,
      onRowFocus: (note: DomainTypes.Note): void => {
        cursor.markActiveNote(note.id);
      },
      onRowKeyDown: createRowKeyDownHandler(openNote),
    };
  },
  buildNoopHandlers = function buildNoopHandlers(): NoopRowHandlers {
    return {
      onActionsRef: noop,
      onCopyNote: noop,
      onDeleteNote: noop,
      onEditNote: noop,
      onInsertNoteAfter: noop,
      onMoveNote: noop,
      onReorderNote: noop,
      onRowBlur: noop,
      onRowMouseDown: noop,
      onRowMouseUp: noop,
      onThumbElement: noop,
      onThumbEnter: noop,
      onThumbLeave: noop,
      onToggleSelection: noop,
    };
  },
  // Callback refs attach during layout, before any parent layout effect runs,
  // So mirror the handlers during mutation to be ready for the first rows.
  useRowHandlersImplReference = function useRowHandlersImplReference(
    options: UseAllNotesRowHandlersOptions,
  ): LockedReferenceObject<RowHandlersImpl | undefined> {
    const handlerReference = useRef<RowHandlersImpl | undefined>(undefined);
    useInsertionEffect((): void => {
      handlerReference.current = createRowHandlersImpl({
        cursor: options.cursor,
        notes: options.notes,
        onApplyTagFilter: options.onApplyTagFilter,
        onOpenNote: options.onOpenNote,
      });
    });
    return handlerReference;
  },
  // One stable handlers object keeps the memoized rows from re-rendering when
  // Only find or the cursor changed; every member reads the latest render
  // Through the ref above.
  useAllNotesRowHandlers = function useAllNotesRowHandlers(
    options: UseAllNotesRowHandlersOptions,
  ): RowHandlers {
    const implReference = useRowHandlersImplReference(options);
    return {
      ...buildNoopHandlers(),
      onApplyTagFilter: (tagName, options) =>
        implReference.current?.onApplyTagFilter(tagName, options),
      onOpenNote: (noteId) => implReference.current?.onOpenNote(noteId),
      onRowClick: (note, event) =>
        implReference.current?.onRowClick(note, event),
      onRowElement: (noteId, element) =>
        implReference.current?.onRowElement(noteId, element),
      onRowFocus: (note) => implReference.current?.onRowFocus(note),
      onRowKeyDown: (note, event) =>
        implReference.current?.onRowKeyDown(note, event),
    };
  };

export default useAllNotesRowHandlers;
