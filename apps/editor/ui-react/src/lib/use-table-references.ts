import type TableViewTypes from "../types/table-view";
import { useRef } from "react";

interface TableReferences {
  readonly bulkBarRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly deferredAnchorFocusRef: LockedReferenceObject<boolean>;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly editorCloseFocusRef: LockedReferenceObject<
    { readonly noteId: number | undefined } | undefined
  >;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
    readonly reset: () => void;
  } | null>;
  readonly focusRestoreNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
  readonly resetColumnScrollRef: LockedReferenceObject<
    (() => void) | undefined
  >;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableScreenRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableShellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

// Refs the screen shares between its controllers: focus memory, the drag
// Gesture, the filter bar's draft and the two scroll resets. They live in one
// Place so the wiring below reads as a list of what the table remembers.
const useTableReferences = function useTableReferences(): TableReferences {
  // Drag feedback lives in the rows, which are its only writer; this ref
  // Mirrors it synchronously so the shell's edge auto-scroll can ask
  // Whether a note is in the air without a table render.
  const dragStateReference = useRef<TableViewTypes.DragState>({
      draggedNoteId: undefined,
      dropTarget: undefined,
    }),
    tableScreenReference = useRef<HTMLElement | null>(null),
    tableShellReference = useRef<HTMLDivElement | null>(null),
    editorOverlayReference = useRef<HTMLElement | null>(null),
    tableFocusAnchorReference = useRef<HTMLElement | null>(null),
    bulkBarReference = useRef<HTMLDivElement | null>(null),
    // A mouse-made selection leaves focus on a checkbox but paints no row
    // Cursor. Escape drops that focus to the anchor, and this remembers the
    // Row the next arrow press should paint so navigation resumes where the
    // Pointer left off instead of jumping to the first row.
    escapeResumeNoteIdReference = useRef<number | undefined>(undefined),
    focusRestoreNoteIdReference = useRef<number | undefined>(undefined),
    // The row to hand the cursor back to once the Note editor closes. The
    // Request is held rather than focused on the spot: `closeEditor` runs
    // While the overlay, and the inert table behind it, is still mounted, so
    // A focus call there is refused and focus falls to <body> even though the
    // Cursor paints. An undefined noteId means the table anchor.
    editorCloseFocusReference = useRef<
      { noteId: number | undefined } | undefined
    >(undefined),
    // The row the keyboard cursor last landed on, kept apart from the live
    // Cursor because it has to outlive focus leaving the table: opening the
    // Note editor moves focus into the overlay and drops the live cursor, but
    // Closing the editor hands the cursor back to this row. Only a change of
    // Row order invalidates it.
    lastRowFocusNoteIdReference = useRef<number | undefined>(undefined),
    // A focus request that has to wait for the row list to reflect the change
    // That produced it, a newly created note or a deleted row's neighbour.
    // `focusRowByNoteId` cannot resolve a note the current list does not
    // Contain yet, so the request is held until the next list, then dropped
    // If the note never arrives (filtered out, or moved to another
    // Collection).
    deferredRowFocusNoteIdReference = useRef<number | undefined>(undefined),
    // The sibling of the deferred row focus: a delete that empties the table
    // Still has the editor overlay mounted when it runs, so the anchor it
    // Needs to focus is inert. The request is held until the list settles.
    deferredAnchorFocusReference = useRef<boolean>(false),
    // A mouse press focuses the row before any drag or click resolves. The
    // Flag marks that focus as mouse-driven so it claims focus memory but not
    // The cursor paint: selection happens on drop, keyboard moves, and
    // Slideshow return, never on mouse down.
    mouseFocusSuppressReference = useRef<boolean>(false),
    // The filter bar owns its draft and field; this ref is only the table's
    // Way to focus it (the `/` shortcut) or reset it (Reset view, collection
    // Switch).
    filterBarReference = useRef<{
      focus: () => void;
      reset: () => void;
    } | null>(null),
    resetColumnScrollReference = useRef<(() => void) | undefined>(undefined);

  return {
    bulkBarRef: bulkBarReference,
    deferredAnchorFocusRef: deferredAnchorFocusReference,
    deferredRowFocusNoteIdRef: deferredRowFocusNoteIdReference,
    dragStateRef: dragStateReference,
    editorCloseFocusRef: editorCloseFocusReference,
    editorOverlayRef: editorOverlayReference,
    escapeResumeNoteIdRef: escapeResumeNoteIdReference,
    filterBarRef: filterBarReference,
    focusRestoreNoteIdRef: focusRestoreNoteIdReference,
    lastRowFocusNoteIdRef: lastRowFocusNoteIdReference,
    mouseFocusSuppressRef: mouseFocusSuppressReference,
    resetColumnScrollRef: resetColumnScrollReference,
    tableFocusAnchorRef: tableFocusAnchorReference,
    tableScreenRef: tableScreenReference,
    tableShellRef: tableShellReference,
  };
};

export default useTableReferences;
