import { useRef } from "react";
import type { RefObject } from "react";
import type { DragState } from "../types/tableView";

interface TableRefs {
  bulkBarRef: RefObject<HTMLDivElement | null>;
  deferredAnchorFocusRef: RefObject<boolean>;
  deferredRowFocusNoteIdRef: RefObject<number | null>;
  dragStateRef: RefObject<DragState>;
  editorCloseFocusRef: RefObject<{ noteId: number | null } | null>;
  editorOverlayRef: RefObject<HTMLElement | null>;
  escapeResumeNoteIdRef: RefObject<number | null>;
  filterBarRef: RefObject<{ focus: () => void; reset: () => void } | null>;
  focusRestoreNoteIdRef: RefObject<number | null>;
  lastRowFocusNoteIdRef: RefObject<number | null>;
  mouseFocusSuppressRef: RefObject<boolean>;
  resetColumnScrollRef: RefObject<(() => void) | null>;
  tableFocusAnchorRef: RefObject<HTMLElement | null>;
  tableScreenRef: RefObject<HTMLElement | null>;
  tableShellRef: RefObject<HTMLDivElement | null>;
}

// Refs the screen shares between its controllers: focus memory, the drag
// gesture, the filter bar's draft and the two scroll resets. They live in one
// place so the wiring below reads as a list of what the table remembers.
export function useTableRefs(): TableRefs {
  // Drag feedback lives in the rows, which are its only writer; this ref
  // mirrors it synchronously so the shell's edge auto-scroll can ask
  // whether a note is in the air without a table render.
  const dragStateRef = useRef<DragState>({
      draggedNoteId: null,
      dropTarget: null,
    }),
    tableScreenRef = useRef<HTMLElement | null>(null),
    tableShellRef = useRef<HTMLDivElement | null>(null),
    editorOverlayRef = useRef<HTMLElement | null>(null),
    tableFocusAnchorRef = useRef<HTMLElement | null>(null),
    bulkBarRef = useRef<HTMLDivElement | null>(null),
    // A mouse-made selection leaves focus on a checkbox but paints no row
    // cursor. Escape drops that focus to the anchor, and this remembers the
    // row the next arrow press should paint so navigation resumes where the
    // pointer left off instead of jumping to the first row.
    escapeResumeNoteIdRef = useRef<number | null>(null),
    focusRestoreNoteIdRef = useRef<number | null>(null),
    // The row to hand the cursor back to once the Note editor closes. The
    // request is held rather than focused on the spot: `closeEditor` runs
    // while the overlay, and the inert table behind it, is still mounted, so
    // a focus call there is refused and focus falls to <body> even though the
    // cursor paints. A null noteId means the table anchor.
    editorCloseFocusRef = useRef<{ noteId: number | null } | null>(null),
    // The row the keyboard cursor last landed on, kept apart from the live
    // cursor because it has to outlive focus leaving the table: opening the
    // note editor moves focus into the overlay and drops the live cursor, but
    // closing the editor hands the cursor back to this row. Only a change of
    // row order invalidates it.
    lastRowFocusNoteIdRef = useRef<number | null>(null),
    // A focus request that has to wait for the row list to reflect the change
    // that produced it, a newly created note or a deleted row's neighbour.
    // `focusRowByNoteId` cannot resolve a note the current list does not
    // contain yet, so the request is held until the next list, then dropped
    // if the note never arrives (filtered out, or moved to another
    // collection).
    deferredRowFocusNoteIdRef = useRef<number | null>(null),
    // The sibling of the deferred row focus: a delete that empties the table
    // still has the editor overlay mounted when it runs, so the anchor it
    // needs to focus is inert. The request is held until the list settles.
    deferredAnchorFocusRef = useRef<boolean>(false),
    // A mouse press focuses the row before any drag or click resolves. The
    // flag marks that focus as mouse-driven so it claims focus memory but not
    // the cursor paint: selection happens on drop, keyboard moves, and
    // slideshow return, never on mouse down.
    mouseFocusSuppressRef = useRef<boolean>(false),
    // The filter bar owns its draft and field; this ref is only the table's
    // way to focus it (the `/` shortcut) or reset it (Reset view, collection
    // switch).
    filterBarRef = useRef<{ focus: () => void; reset: () => void } | null>(
      null,
    ),
    resetColumnScrollRef = useRef<(() => void) | null>(null);

  return {
    dragStateRef,
    tableScreenRef,
    tableShellRef,
    editorOverlayRef,
    tableFocusAnchorRef,
    bulkBarRef,
    escapeResumeNoteIdRef,
    focusRestoreNoteIdRef,
    editorCloseFocusRef,
    lastRowFocusNoteIdRef,
    deferredRowFocusNoteIdRef,
    deferredAnchorFocusRef,
    mouseFocusSuppressRef,
    filterBarRef,
    resetColumnScrollRef,
  };
}
