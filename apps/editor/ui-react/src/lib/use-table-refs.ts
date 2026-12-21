import { type RefObject, useRef } from "react";
import type TableViewTypes from "../types/table-view";

interface TableRefs {
  bulkBarRef: RefObject<HTMLDivElement | null>;
  deferredAnchorFocusRef: RefObject<boolean>;
  deferredRowFocusNoteIdRef: RefObject<number | undefined>;
  dragStateRef: RefObject<TableViewTypes.DragState>;
  editorCloseFocusRef: RefObject<{ noteId: number | undefined } | undefined>;
  editorOverlayRef: RefObject<HTMLElement | null>;
  escapeResumeNoteIdRef: RefObject<number | undefined>;
  filterBarRef: RefObject<{ focus: () => void; reset: () => void } | null>;
  focusRestoreNoteIdRef: RefObject<number | undefined>;
  lastRowFocusNoteIdRef: RefObject<number | undefined>;
  mouseFocusSuppressRef: RefObject<boolean>;
  resetColumnScrollRef: RefObject<(() => void) | undefined>;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
  tableScreenRef: RefObject<HTMLElement | null>;
  tableShellRef: RefObject<HTMLDivElement | null>;
}

// Refs the screen shares between its controllers: focus memory, the drag
// Gesture, the filter bar's draft and the two scroll resets. They live in one
// Place so the wiring below reads as a list of what the table remembers.
const useTableRefs = function useTableRefs(): TableRefs {
  // Drag feedback lives in the rows, which are its only writer; this ref
  // Mirrors it synchronously so the shell's edge auto-scroll can ask
  // Whether a note is in the air without a table render.
  const dragStateRef = useRef<TableViewTypes.DragState>({
      draggedNoteId: undefined,
      dropTarget: undefined,
    }),
    tableScreenRef = useRef<HTMLElement | null>(null),
    tableShellRef = useRef<HTMLDivElement | null>(null),
    editorOverlayRef = useRef<HTMLElement | null>(null),
    tableFocusAnchorRef = useRef<HTMLElement | null>(null),
    bulkBarRef = useRef<HTMLDivElement | null>(null),
    // A mouse-made selection leaves focus on a checkbox but paints no row
    // Cursor. Escape drops that focus to the anchor, and this remembers the
    // Row the next arrow press should paint so navigation resumes where the
    // Pointer left off instead of jumping to the first row.
    escapeResumeNoteIdRef = useRef<number | undefined>(undefined),
    focusRestoreNoteIdRef = useRef<number | undefined>(undefined),
    // The row to hand the cursor back to once the Note editor closes. The
    // Request is held rather than focused on the spot: `closeEditor` runs
    // While the overlay, and the inert table behind it, is still mounted, so
    // A focus call there is refused and focus falls to <body> even though the
    // Cursor paints. An undefined noteId means the table anchor.
    editorCloseFocusRef = useRef<{ noteId: number | undefined } | undefined>(
      undefined,
    ),
    // The row the keyboard cursor last landed on, kept apart from the live
    // Cursor because it has to outlive focus leaving the table: opening the
    // Note editor moves focus into the overlay and drops the live cursor, but
    // Closing the editor hands the cursor back to this row. Only a change of
    // Row order invalidates it.
    lastRowFocusNoteIdRef = useRef<number | undefined>(undefined),
    // A focus request that has to wait for the row list to reflect the change
    // That produced it, a newly created note or a deleted row's neighbour.
    // `focusRowByNoteId` cannot resolve a note the current list does not
    // Contain yet, so the request is held until the next list, then dropped
    // If the note never arrives (filtered out, or moved to another
    // Collection).
    deferredRowFocusNoteIdRef = useRef<number | undefined>(undefined),
    // The sibling of the deferred row focus: a delete that empties the table
    // Still has the editor overlay mounted when it runs, so the anchor it
    // Needs to focus is inert. The request is held until the list settles.
    deferredAnchorFocusRef = useRef<boolean>(false),
    // A mouse press focuses the row before any drag or click resolves. The
    // Flag marks that focus as mouse-driven so it claims focus memory but not
    // The cursor paint: selection happens on drop, keyboard moves, and
    // Slideshow return, never on mouse down.
    mouseFocusSuppressRef = useRef<boolean>(false),
    // The filter bar owns its draft and field; this ref is only the table's
    // Way to focus it (the `/` shortcut) or reset it (Reset view, collection
    // Switch).
    filterBarRef = useRef<{ focus: () => void; reset: () => void } | null>(
      null,
    ),
    resetColumnScrollRef = useRef<(() => void) | undefined>(undefined);

  return {
    bulkBarRef,
    deferredAnchorFocusRef,
    deferredRowFocusNoteIdRef,
    dragStateRef,
    editorCloseFocusRef,
    editorOverlayRef,
    escapeResumeNoteIdRef,
    filterBarRef,
    focusRestoreNoteIdRef,
    lastRowFocusNoteIdRef,
    mouseFocusSuppressRef,
    resetColumnScrollRef,
    tableFocusAnchorRef,
    tableScreenRef,
    tableShellRef,
  };
};

export default useTableRefs;
