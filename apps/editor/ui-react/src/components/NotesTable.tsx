import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type FocusEvent as ReactFocusEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  deleteNote,
  getNotes,
  getTags,
  updateNotesOwned,
  updateNotesTags,
} from "../lib/api";
import {
  copyTextToClipboard,
  formatNoteAsTsvRow,
} from "../lib/noteClipboard";
import {
  isEditableElement,
  MODAL_SURFACE_SELECTOR,
  TABLE_RAIL_SELECTOR,
} from "../lib/editableElement";
import { collectionDeleteConfirmation } from "../lib/collectionActions";
import { reportConnectionFailure } from "../lib/connection";
import { isEmptyLibrary } from "../lib/libraryState";
import { CATALOG_ROUTES } from "../lib/routes";
import {
  clearLegacyTableState,
  defaultTableState,
  keepsADataColumn,
  loadTableState,
  pruneTableStates,
  saveTableState,
} from "../lib/notesTableState";
import { selectedRunFor } from "../lib/noteRuns";
import { useNotesTable } from "../lib/useNotesTable";
import { useTableShortcuts } from "../lib/useTableShortcuts";
import { useTableReorder } from "../lib/useTableReorder";
import { useTableSelection } from "../lib/useTableSelection";
import {
  COLUMN_SCROLL_STEP,
} from "../lib/tableColumnPan";
import {
  buildTableHash,
  conditionsFromRoute,
  emptyTableRoute,
  hasSlideshowContext,
  isCreateRoute,
  isEditNoteRoute,
  parseTableHash,
  validPreviewKinds,
} from "../lib/tableRoute";
import type {
  TableRoute,
  TableRouteInput,
  TableSlideshowContext,
} from "../lib/tableRoute";
import {
  dataColumns,
  defaultSortKey,
  getTableColumn,
  hideableColumnKeys,
  hideableColumns,
  hideableDataColumns,
  tableColumns,
  validSortKeys,
} from "../lib/tableColumns";
import {
  addTagCondition,
  applyNoteView,
  parseConditionsParam,
  serializeConditions,
} from "../lib/noteView";
import { noteThumbnailPath } from "../lib/tableCells";
import { makeCondition, parseFilterInput } from "../lib/tableFilters";
import { collectTagNames } from "../lib/tagNames";
import { AddNoteButton } from "./AddNoteButton";
import { useConfirmation } from "./ConfirmDialog";
import { BulkOwnershipPanel } from "./BulkOwnershipPanel";
import { BulkTagPanel } from "./BulkTagPanel";
import { NoteEditForm } from "./NoteEditForm";
import { NoCollectionsPrompt } from "./NoCollectionsPrompt";
import { NotesTableView } from "./NotesTableView";
import type {
  ActionsMenuHandle,
  ConditionsUpdater,
  DragState,
  NotesTableController,
  RowHandlers,
} from "./NotesTableView";
import { ActionsMenu } from "./ActionsMenu";
import { Slideshow } from "./Slideshow";
import { TableBulkBar } from "./TableBulkBar";
import { ToastHost, useToastHost } from "./Toast";
import { MoveNotesDialog } from "./MoveNotesDialog";
import type {
  Collection,
  FilterCondition,
  FilterField,
  Note,
  SortDirection,
} from "../types/domain";
import type { ApiError } from "../types/api";
import type { ToastHandle } from "./Toast";

interface MoveRequest {
  noteIds: number[];
}

interface ThumbPreviewState {
  noteId: number;
  top: number | null;
  left: number | null;
}

interface PendingSlideshowLanding {
  removedId: number;
  landingId: number | null;
}

interface DeleteFocus {
  rowNoteId: number | null;
  emptiesView: boolean;
}

export interface NotesTableProps {
  collection: Collection | null;
  /** Null on the unsaved-collection draft route. */
  collectionId: number | null;
  collections: Collection[];
  collectionsError: string;
  loadingCollections: boolean;
  onNoteCountChange?:
    | ((collectionId: number, count: number) => void)
    | null;
  isNewCollection?: boolean;
  newCollectionName?: string;
  onNewCollectionNameChange?: ((name: string) => void) | null;
  onSaveNewCollection?: (() => void | Promise<void>) | null;
  onCancelNewCollection?: (() => void) | null;
  savingNewCollection?: boolean;
  newCollectionError?: string;
  onRenameCollection?: ((name: string) => void | Promise<void>) | null;
  onDeleteCollection?: (() => void | Promise<void>) | null;
  isCollectionEditing?: boolean;
  collectionEditName?: string;
  onCollectionEditNameChange?: ((name: string) => void) | null;
  onCollectionEditNameBlur?: (() => void) | null;
  onCollectionEditNameKeyDown?:
    | ((event: ReactKeyboardEvent<HTMLInputElement>) => void)
    | null;
  collectionEditFieldRef?: RefObject<HTMLInputElement | null> | null;
  collectionEditError?: string;
  onSaveCollectionEdit?: (() => void | Promise<void>) | null;
  onCancelCollectionEdit?: (() => void) | null;
  onDeleteCollectionEdit?: (() => void) | null;
  savingCollectionEdit?: boolean;
  deletingCollectionEdit?: boolean;
  canSaveCollectionEdit?: boolean;
  collectionEditDialog?: ReactNode;
}


interface TableView {
  sortKey: string | null;
  sortDirection: SortDirection;
  visibleColumnKeys: string[];
}
// A slideshow URL that carries sort context owns the sort for the render it
// opens on; a plain visit uses the collection's saved structure.
function initialTableView(
  collectionId: number | null,
  route: TableRoute,
): TableView {
  // No saved structure exists for the unsaved-collection draft route, so it
  // opens on the defaults exactly as a fresh collection would.
  const savedState =
    collectionId == null ? defaultTableState() : loadTableState(collectionId);

  if (route?.kind !== "slideshow") {
    return savedState;
  }

  const routeSortKey = route.slideshowSortKey;
  const routeSortDirection = route.slideshowSortDirection;

  return {
    ...savedState,
    sortKey:
      routeSortKey && validSortKeys.has(routeSortKey)
        ? routeSortKey
        : savedState.sortKey,
    sortDirection:
      routeSortDirection === "asc" || routeSortDirection === "desc"
        ? routeSortDirection
        : savedState.sortDirection,
  };
}
// never `note.denomination`.
function noteDisplayName(note: Note | null | undefined): string {
  const catalog = String(note?.catalog_number ?? "").trim();
  const denomination = String(note?.denomination ?? "").trim();
  const name = [catalog, denomination].filter(Boolean).join(" · ");

  return name || `Note ${note?.id ?? ""}`.replace(/\s+$/, "");
}

function noteIdentityDetails(note: Note | null | undefined): string {
  return [
    note?.grading_company,
    note?.grade,
    note?.serial ? `serial ${note.serial}` : null,
    note?.issue_date,
  ]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" · ");
}
// Where a delete leaves the cursor, resolved against the list the delete is
// applied to. `rowNoteId` is the note that slides into the highest removed
// slot, or the new last row when the removals ran past the end; it is null
// when no removed note was on screen. `emptiesView` is true when the
// deletions take the last visible row, which needs the table anchor instead
// of a row. The slot is picked before the delete because a position cannot be
// resolved against a list that no longer contains the removed rows.
function deleteFocusAfterRemoval(noteList: Note[], removedIds: number[]): { rowNoteId: number | null; emptiesView: boolean } {
  const removed = new Set(removedIds);
  const remaining = noteList.filter((note) => !removed.has(note.id));
  const firstRemovedIndex = noteList.findIndex((note) => removed.has(note.id));

  return {
    rowNoteId:
      firstRemovedIndex < 0 || !remaining.length
        ? null
        : remaining[Math.min(firstRemovedIndex, remaining.length - 1)].id,
    emptiesView: noteList.length > 0 && !remaining.length,
  };
}

// Where the slideshow lands after the note with `removedId` leaves its list:
// the note that slips into the removed slot, else the one before it, else the
// first. Null means the list emptied and there is no slide to land on. Resolved
// against the list the delete is applied to, before the removal lands, so the
// landing is known before the route-sync effect reacts to the shorter list.
function slideshowLandingNoteId(noteList: Note[], removedId: number): number | null {
  const removedIndex = noteList.findIndex((note) => note.id === removedId);

  if (removedIndex < 0) {
    return null;
  }

  const remaining = noteList.filter((note) => note.id !== removedId);

  if (!remaining.length) {
    return null;
  }

  const landing =
    remaining[removedIndex] ?? remaining[removedIndex - 1] ?? remaining[0];

  return landing.id;
}

// Drops `removedId` and closes the ID-column gap the same way the backend
// does (`display_order - 1 WHERE display_order > removed_order`), so the
// optimistic list never shows stale IDs while the refetch is skipped. A note
// without a `display_order` only filters, matching the backend's no-op.
function dropNotesAndRenumber(noteList: Note[], removedIds: number[]): Note[] {
  const removed = new Set(removedIds);

  if (!removed.size) {
    return noteList;
  }

  const removedOrders = noteList
    .filter((note) => removed.has(note.id))
    .map((note) => note.display_order)
    .filter((order): order is number => order != null);
  const remaining = noteList.filter((note) => !removed.has(note.id));

  if (!removedOrders.length) {
    return remaining;
  }

  return remaining.map((note) => {
    const displayOrder = note.display_order;

    if (displayOrder == null) {
      return note;
    }

    const shift = removedOrders.filter(
      (removedOrder) => removedOrder < displayOrder,
    ).length;

    return shift ? { ...note, display_order: displayOrder - shift } : note;
  });
}

function dropNoteAndRenumber(noteList: Note[], removedId: number): Note[] {
  return dropNotesAndRenumber(noteList, [removedId]);
}

function parsePositiveInteger(value: unknown): number | null {
  const parsedValue = Number.parseInt(String(value ?? ""), 10);
  return Number.isInteger(parsedValue) && parsedValue > 0 ? parsedValue : null;
}

interface CollectionCommitPairProps {
  cancelDisabled: boolean;
  onCancel: () => void;
  saveDisabled: boolean;
  saving: boolean;
}

function CollectionCommitPair({
  cancelDisabled,
  onCancel,
  saveDisabled,
  saving,
}: CollectionCommitPairProps) {
  return (
    <>
      <button
        className="button button-primary"
        disabled={saveDisabled}
        title="Save (Enter)"
        type="submit"
      >
        {saving ? "Saving…" : "Save"}
      </button>
      <button
        className="button"
        disabled={cancelDisabled}
        onClick={onCancel}
        title="Cancel (Esc)"
        type="button"
      >
        Cancel
      </button>
    </>
  );
}

function NotesTable({
  collection,
  collectionId,
  collections,
  collectionsError,
  loadingCollections,
  onNoteCountChange = null,
  isNewCollection = false,
  newCollectionName = "",
  onNewCollectionNameChange = null,
  onSaveNewCollection = null,
  onCancelNewCollection = null,
  savingNewCollection = false,
  newCollectionError = "",
  onRenameCollection = null,
  onDeleteCollection = null,
  isCollectionEditing = false,
  collectionEditName = "",
  onCollectionEditNameChange = null,
  onCollectionEditNameBlur = null,
  onCollectionEditNameKeyDown = null,
  collectionEditFieldRef = null,
  collectionEditError = "",
  onSaveCollectionEdit = null,
  onCancelCollectionEdit = null,
  onDeleteCollectionEdit = null,
  savingCollectionEdit = false,
  deletingCollectionEdit = false,
  canSaveCollectionEdit = false,
  collectionEditDialog = null,
}: NotesTableProps) {
  const initialRouteRef = useRef<TableRoute>(
    typeof window === "undefined"
      ? emptyTableRoute()
      : parseTableHash(window.location.hash),
  );
  const rowActionsMenuMapRef = useRef(new Map<number, ActionsMenuHandle>());
  const thumbPreviewElementMapRef = useRef(new Map<number, HTMLElement>());
  // Drag feedback lives in the rows (see TableRows.jsx), which are its only
  // writer; this ref mirrors it synchronously so the shell's edge auto-scroll
  // can ask whether a note is in the air without a table render.
  const dragStateRef = useRef<DragState>({
    draggedNoteId: null,
    dropTarget: null,
  });
  const tableScreenRef = useRef<HTMLElement | null>(null);
  const tableShellRef = useRef<HTMLDivElement | null>(null);
  // The memoized rows receive one stable handlers object; its members call
  // through this ref so they always read the current render's state without
  // changing identity.
  const rowHandlerImplRef = useRef<RowHandlers | null>(null);
  const editorOverlayRef = useRef<HTMLElement | null>(null);
  const tableFocusAnchorRef = useRef<HTMLElement | null>(null);
  const currentRouteRef = useRef<TableRoute | null>(null);
  const bulkBarRef = useRef<HTMLDivElement | null>(null);
  // A mouse-made selection leaves focus on a checkbox but paints no row
  // cursor. Escape drops that focus to the anchor, and this remembers the
  // row the next arrow press should paint so navigation resumes where the
  // pointer left off instead of jumping to the first row.
  const escapeResumeNoteIdRef = useRef<number | null>(null);
  const focusRestoreNoteIdRef = useRef<number | null>(null);
  // The row to hand the cursor back to once the Note editor closes. The
  // request is held rather than focused on the spot: `closeEditor` runs while
  // the overlay — and the inert table behind it — is still mounted, so a focus
  // call there is refused and focus falls to <body> even though the cursor
  // paints. A null noteId means the table anchor.
  const editorCloseFocusRef = useRef<{ noteId: number | null } | null>(null);
  // The row the keyboard cursor last landed on, kept apart from
  // `focusedRowIdRef` because it has to outlive focus leaving the table:
  // opening the note editor moves focus into the overlay and drops the live
  // cursor, but closing the editor hands the cursor back to this row. Only a
  // change of row order invalidates it.
  const lastRowFocusNoteIdRef = useRef<number | null>(null);
  // A focus request that has to wait for `orderedNotes` to reflect the
  // change that produced it — a newly created note, or a deleted row's
  // neighbour. `focusRowByNoteId` cannot resolve a note the current list
  // does not contain yet, so the request is held until the next list, then
  // dropped if the note never arrives (filtered out, or moved to another
  // collection).
  const deferredRowFocusNoteIdRef = useRef<number | null>(null);
  // The sibling of the deferred row focus: a delete that empties the table
  // still has the editor overlay mounted when it runs, so the anchor it needs
  // to focus is inert. The request is held until the list settles.
  const deferredAnchorFocusRef = useRef<boolean>(false);
  // A delete from the Notes editor records the slide it should land on before
  // it removes the note. The route-sync effect is the single place that reacts
  // to a route whose note has left the list, so it consumes this intent and
  // moves the slideshow on rather than bouncing to the Table.
  const pendingSlideshowLandingRef = useRef<PendingSlideshowLanding | null>(
    null,
  );
  // A mouse press focuses the row before any drag or click resolves. The
  // flag marks that focus as mouse-driven so it claims focus memory but
  // not the cursor paint: selection happens on drop, keyboard moves, and
  // slideshow return — never on mouse down.
  const mouseFocusSuppressRef = useRef<boolean>(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Table structure — sort and visible columns — is one saved, per-collection
  // preference. Filters, search and selection are not: they are seeded from a
  // slideshow URL when it carries context and otherwise start empty.
  const [tableView, setTableView] = useState<TableView>(() =>
    initialTableView(collectionId, initialRouteRef.current),
  );
  const [tableViewCollectionId, setTableViewCollectionId] =
    useState<number | null>(collectionId);
  // The payload the table is currently showing, so the save effect can tell a
  // user change from a collection switch or the initial load.
  const savedTableViewRef = useRef<{
    collectionId: number | null;
    tableView: TableView;
  }>({ collectionId, tableView });

  // A collection switch swaps in that collection's saved structure during the
  // same render, so no commit ever paints the previous collection's sort or
  // columns and the save effect cannot write them under the new id.
  if (tableViewCollectionId !== collectionId) {
    setTableViewCollectionId(collectionId);
    setTableView(
      collectionId == null
        ? defaultTableState()
        : loadTableState(collectionId),
    );
  }

  const { sortDirection, sortKey, visibleColumnKeys } = tableView;

  // The All-fields chip searches only the columns the collector can see, so a
  // hidden column can never keep hiding rows.
  const searchColumns = useMemo(
    () =>
      dataColumns.filter(
        (column) =>
          !column.hideable || visibleColumnKeys.includes(column.key),
      ),
    [visibleColumnKeys],
  );

  useEffect(() => {
    // Drops saved settings from before the per-collection table state.
    clearLegacyTableState();
  }, []);

  useEffect(() => {
    // A deleted collection leaves nobody to read its saved table structure.
    if (loadingCollections || collectionsError || !Array.isArray(collections)) {
      return;
    }

    pruneTableStates(collections.map((collection) => collection.id));
  }, [collections, collectionsError, loadingCollections]);

  const [notes, setNotes] = useState<Note[]>([]);
  // Synchronous mirror of the painted list for a key repeat that lands before
  // the state update has committed.
  const notesRef = useRef(notes);
  notesRef.current = notes;
  // The collection the `notes` state belongs to. A route change renders once
  // with the new id and the previous collection's rows still in state, so the
  // hand-off reveal waits for this to name the destination before it looks
  // for the moved notes.
  const notesCollectionIdRef = useRef<number | null>(null);
  // Filter chips: view state only. A cold-opened slideshow URL carries the
  // chips so closing the slideshow returns to the same filtered table.
  const [conditions, setConditions] = useState<FilterCondition[]>(() =>
    conditionsFromRoute(initialRouteRef.current),
  );
  const hadConditionsRef = useRef(conditions.length > 0);
  // The filter bar owns its draft and field; this ref is only the table's way
  // to focus it (the `/` shortcut) or reset it (Reset view, collection switch).
  const filterBarRef = useRef<{
    focus: () => void;
    reset: () => void;
  } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  // The toast owns its message and timer; the table only tells it when to
  // show one. Messages go through the shell's host, so the sidebar and every
  // other chrome surface share the same card. A table rendered on its own
  // mounts its own host instead; the shell's presence removes the local one,
  // so the app never shows two.
  const shellToastRef = useToastHost();
  const localToastRef = useRef<ToastHandle | null>(null);
  // The shell host's ref may be a ref object or a callback; the table only
  // reads `.current`, so narrow it at the boundary.
  const toastRef: RefObject<ToastHandle | null> =
    (shellToastRef as RefObject<ToastHandle | null> | null) ?? localToastRef;
  // The one Move dialog, opened by the bulk bar or a row menu. It holds the
  // notes as an ordered list, because a bulk move keeps the order the
  // collector sees in the table.
  const [moveRequest, setMoveRequest] = useState<MoveRequest | null>(null);
  // The bulk Tag panel. The Table owns the open state, the vocabulary fetch and
  // the write; the panel only stages an add/remove set against the selection.
  const [tagsOpen, setTagsOpen] = useState(false);
  const [tagVocabulary, setTagVocabulary] = useState<string[]>([]);
  const [tagVocabularyLoading, setTagVocabularyLoading] = useState(false);
  const [tagVocabularyError, setTagVocabularyError] = useState("");
  const [tagsSaving, setTagsSaving] = useState(false);
  const [tagsError, setTagsError] = useState("");
  const bulkTagsButtonRef = useRef<HTMLButtonElement | null>(null);
  // The bulk Ownership panel follows the same shape: one panel, one staged
  // choice, one write. It replaces the old Mark owned / Mark unowned pair.
  const [ownershipOpen, setOwnershipOpen] = useState(false);
  const [ownershipSaving, setOwnershipSaving] = useState(false);
  const [ownershipError, setOwnershipError] = useState("");
  const bulkOwnershipButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!tagsOpen || !Number.isInteger(collectionId)) {
      return undefined;
    }

    let active = true;
    setTagVocabularyLoading(true);
    setTagVocabularyError("");

    getTags(collectionId)
      .then((payload) => {
        if (active) {
          setTagVocabulary(
            (payload.tags ?? []).map((tag) => tag.name).filter(Boolean),
          );
        }
      })
      .catch((fetchError) => {
        if (active) {
          // The panel merges the selection's own Tags in, so a failed fetch
          // degrades the suggestions instead of blocking the edit.
          setTagVocabulary([]);
          setTagVocabularyError(fetchError.message);
        }
      })
      .finally(() => {
        if (active) {
          setTagVocabularyLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [collectionId, tagsOpen]);

  // A hand-off from another table (a move or create that redirected here):
  // the notes to reveal, in the order the move saw them, once this table's
  // own list has landed. The first id is the one that takes focus.
  const pendingHighlightNoteIdsRef = useRef<number[] | null>(null);

  // A move or a create that switched collections lands here with a one-shot
  // hand-off: the toast to show on this table, and the notes to reveal. It
  // also reopens the destination fresh: default sort, no filters, no search.
  // The route state is cleared at once so a refresh or a back-navigation does
  // not replay it.
  const handoffState = location.state;
  useEffect(() => {
    if (!handoffState) {
      return;
    }

    if (handoffState.toast) {
      toastRef.current?.show(handoffState.toast);
    }

    const highlightedIds = handoffState.highlightNoteIds ?? [];
    pendingHighlightNoteIdsRef.current = highlightedIds.length
      ? highlightedIds
      : null;

    const defaults = defaultTableState();
    setTableView((current) => ({
      ...current,
      sortKey: defaults.sortKey,
      sortDirection: defaults.sortDirection,
    }));

    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: null,
    });
    // The state is consumed exactly once; the navigation itself is not a
    // reason to run again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handoffState]);

  const canMoveNotes =
    Array.isArray(collections) && collections.length > 1;
  const [loading, setLoading] = useState(true);
  // Bumped by the load-error panel's Try again. It is the effect's only
  // manual trigger: collection switches and the first mount change the other
  // dependencies.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [slideshowNotes, setSlideshowNotes] = useState<Note[]>([]);
  const [thumbPreviewState, setThumbPreviewState] =
    useState<ThumbPreviewState | null>(null);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState<boolean>(false);
  const [columnFilterHeights, setColumnFilterHeights] = useState<
    Record<string, number>
  >({});
  // The scrollbar owns its metrics; the table only needs to know whether its
  // gutter column is showing, which changes the column widths.
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const editorDirtyRef = useRef<boolean>(false);
  // Whether the Note editor's Image popover is the layer holding Escape.
  const editorImagePreviewOpenRef = useRef<boolean>(false);
  const confirmOpenRef = useRef<boolean>(false);
  const closeEditorRef = useRef<(() => void) | null>(null);
  const collectionNameFieldRef = useRef<HTMLInputElement | null>(null);
  // Inline collection rename in the view header. Edit mode keeps its own
  // draft and form props; this state is only ever used from the view route.
  const [renamingCollection, setRenamingCollection] = useState(false);
  const [collectionRenameDraft, setCollectionRenameDraft] = useState("");
  const [collectionActionError, setCollectionActionError] = useState("");
  const [savingCollectionRename, setSavingCollectionRename] = useState(false);
  const collectionRenameFieldRef = useRef<HTMLInputElement | null>(null);
  const collectionTitleButtonRef = useRef<HTMLButtonElement | null>(null);
  const collectionRenameErrorId = useId();
  const wasRenamingCollectionRef = useRef<boolean>(false);
  const {
    confirm: requestConfirmation,
    dialog: confirmDialog,
    isOpen: confirmOpen,
  } = useConfirmation();
  confirmOpenRef.current = confirmOpen;
  const handleEditorDirtyChange = useCallback((dirty: boolean) => {
    editorDirtyRef.current = dirty;
  }, []);
  const handleEditorImagePreviewChange = useCallback((open: boolean) => {
    editorImagePreviewOpenRef.current = open;
  }, []);

  // A not-yet-saved collection has no view to rename: its header is the
  // draft form from the start, focused so the name can be typed at once.
  const showingNewCollectionForm = isNewCollection;
  useEffect(() => {
    if (!showingNewCollectionForm) {
      return;
    }

    const field = collectionNameFieldRef.current;

    if (field) {
      field.focus();
      field.select?.();
    }
  }, [showingNewCollectionForm]);

  function handleNewCollectionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSaveNewCollection?.();
  }

  function handleNewCollectionNameKeyDown(
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancelNewCollection?.();
    }
  }

  // Inline rename lands the cursor in the title field, selected, so the name
  // can be retyped at once. `e` from the table opens this same state.
  useEffect(() => {
    if (!renamingCollection) {
      return;
    }

    const field = collectionRenameFieldRef.current;

    if (field) {
      field.focus();
      field.select?.();
    }
  }, [renamingCollection]);

  // Closing the field hands focus back to the title: saving, cancelling and a
  // dismissed confirm all unmount the control that had focus.
  useEffect(() => {
    if (wasRenamingCollectionRef.current && !renamingCollection) {
      collectionTitleButtonRef.current?.focus();
    }

    wasRenamingCollectionRef.current = renamingCollection;
  }, [renamingCollection]);

  // A collection switch abandons an open rename: its draft belongs to the
  // collection that was on screen.
  useEffect(() => {
    setRenamingCollection(false);
    setCollectionRenameDraft("");
    setCollectionActionError("");
  }, [collectionId]);

  function startCollectionRename() {
    if (!collection || !onRenameCollection) {
      return;
    }

    setRenamingCollection(true);
    setCollectionRenameDraft(collection.name);
    setCollectionActionError("");
  }

  function cancelCollectionRename() {
    if (savingCollectionRename) {
      return;
    }

    setRenamingCollection(false);
    setCollectionRenameDraft("");
    setCollectionActionError("");
  }

  async function submitCollectionRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!collection || !onRenameCollection || savingCollectionRename) {
      return;
    }

    const trimmed = collectionRenameDraft.trim();

    if (!trimmed) {
      setCollectionActionError("A collection name is required.");
      return;
    }

    if (trimmed === collection.name) {
      cancelCollectionRename();
      return;
    }

    setSavingCollectionRename(true);
    setCollectionActionError("");

    try {
      await onRenameCollection(trimmed);
      setRenamingCollection(false);
      setCollectionRenameDraft("");
    } catch (error) {
      setCollectionActionError(
        (error as ApiError).message || "Could not rename the collection.",
      );
    } finally {
      setSavingCollectionRename(false);
    }
  }

  function handleCollectionRenameKeyDown(
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelCollectionRename();
    }
  }

  async function handleDeleteCollectionAction() {
    if (!collection || !onDeleteCollection) {
      return;
    }

    setCollectionActionError("");

    const confirmed = await requestConfirmation(
      collectionDeleteConfirmation(collection.name),
    );

    if (!confirmed) {
      collectionTitleButtonRef.current?.focus();
      return;
    }

    try {
      await onDeleteCollection();
    } catch (error) {
      setCollectionActionError(
        (error as ApiError).message || "Could not delete the collection.",
      );
    }
  }

  const collectionActionItems = [
    onRenameCollection
      ? {
          key: "rename",
          label: "Rename",
          icon: "edit",
          onSelect: startCollectionRename,
        }
      : null,
    onDeleteCollection
      ? {
          key: "delete",
          label: "Delete collection…",
          icon: "delete",
          danger: true,
          separated: Boolean(onRenameCollection),
          onSelect: handleDeleteCollectionAction,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item != null);

  // An empty library is not an outage; a failed load keeps its inline
  // `collectionsError` instead.
  const noCollections = isEmptyLibrary({
    collections,
    collectionsError,
    loadingCollections,
  });
  // Tag names offered as suggestions when the Tags field is selected. The
  // chips still commit with Enter; the list only saves typing.
  const tagNames = useMemo(() => collectTagNames(notes), [notes]);

  const currentRoute = useMemo(
    () => parseTableHash(location.hash),
    [location.hash],
  );
  // Latest route for effects that must not re-run on route changes (e.g.
  // the filter reset below, which answers only to collection changes).
  currentRouteRef.current = currentRoute;
  const orderedNotes = useMemo(
    () =>
      applyNoteView(notes, {
        conditions,
        searchColumns,
        sortDirection,
        sortKey,
      }),
    [conditions, notes, searchColumns, sortDirection, sortKey],
  );
  const {
    allVisibleSelected,
    clearSelection,
    selectedIdSet,
    selectedIds,
    selectedIdsRef,
    selectedNotes,
    selectionTabArmedRef,
    setSelectedIds,
    someVisibleSelected,
    toggleAllVisible,
    toggleNote,
    userSelectionChangeRef,
  } = useTableSelection({ notes, orderedNotes });

  // A staged change belongs to the selection it was built against: any row
  // checkbox or Select all change closes the open panel and discards it.
  useEffect(() => {
    setTagsOpen(false);
    setTagsError("");
    setOwnershipOpen(false);
    setOwnershipError("");
  }, [selectedIds]);

  // A note handed over by a move or create in another collection is revealed
  // once this table's own list has landed (see the reveal effect after the
  // collection-switch scroll reset: the reset must run first, or it takes the
  // scroll back to the top before the row can be seen or focused).
  // The painted row list lags one step behind the filter state: inputs,
  // chips, and counts stay instant while the heavy row re-mount happens in
  // a background render. Everything that reads note *identity* (selection,
  // nav, slideshow) keeps using the urgent list.
  // The painted row list and the marks that explain it lag one step behind the
  // filter state, together: input, chips and counts stay instant while the
  // heavy row re-mount happens in a background render. Deferring them as one
  // value keeps a commit to a single repaint of the new row set.
  const paintedView = useMemo(
    () => ({ conditions, notes: orderedNotes }),
    [conditions, orderedNotes],
  );
  const deferredView = useDeferredValue(paintedView);
  const deferredOrderedNotes = deferredView.notes;
  const deferredConditions = deferredView.conditions;
  const rowsPending = deferredView !== paintedView;
  const slideshowRouteActive = currentRoute.kind === "slideshow";
  const creatingNote = isCreateRoute(currentRoute);
  const editingNoteId = isEditNoteRoute(currentRoute)
    ? currentRoute.noteId
    : null;
  // The editor is a modal overlay: while it is open, the table and the
  // slideshow behind it must not be reachable, so a stray Tab cannot click
  // "Edit note", the toolbar, or a row and discard unsaved work silently.
  const editorOverlayOpen = Boolean(editingNoteId || creatingNote);
  const createAfterId =
    creatingNote &&
    currentRoute.afterId &&
    notes.some((note) => note.id === currentRoute.afterId)
      ? currentRoute.afterId
      : null;
  const createBeforeId =
    creatingNote &&
    currentRoute.beforeId &&
    notes.some((note) => note.id === currentRoute.beforeId)
      ? currentRoute.beforeId
      : null;
  const createOverlayReferenceId =
    creatingNote &&
    currentRoute.overlayCreate &&
    slideshowNotes.some((note) => note.id === currentRoute.noteId)
      ? currentRoute.noteId
      : null;
  const createPositionReferenceId =
    createAfterId ?? createBeforeId ?? createOverlayReferenceId;
  const createPositionMode = createAfterId
    ? "after"
    : createPositionReferenceId
      ? "before"
      : "end";
  const slideshowIndex = slideshowRouteActive
    ? slideshowNotes.findIndex((note) => note.id === currentRoute.noteId)
    : -1;
  // The header chip names the filter the walk is actually using: the route's
  // snapshot, not the live chips the table may have edited behind the room.
  const slideshowFilterConditions = slideshowRouteActive
    ? conditionsFromRoute(currentRoute)
    : conditions;
  // The room only exists once both the route and its frozen list have landed.
  // Everything that hides the page behind it keys off the same condition, so a
  // cold link or a list still settling can never leave a dead, inert screen.
  const slideshowOpen =
    slideshowRouteActive && slideshowNotes.length > 0 && slideshowIndex >= 0;
  // The Note editor counts and navigates within the list it was opened from:
  // the slideshow's frozen list when opened over it, the current table view
  // otherwise. This is what makes "5" mean the same thing in both places.
  const editorList =
    slideshowRouteActive && slideshowNotes.length
      ? slideshowNotes
      : orderedNotes;
  const editingNoteIndex = editingNoteId
    ? editorList.findIndex((note) => note.id === editingNoteId)
    : -1;
  // Where the incoming Note will sit: before or after the reference Note, or
  // at the end of the list. The arrows and typed jumps move relative to that
  // slot, wrapping around the ends exactly as edit mode does.
  const createSlotIndex = creatingNote
    ? (() => {
        if (createPositionReferenceId == null) {
          return editorList.length;
        }

        const referenceIndex = editorList.findIndex(
          (note) => note.id === createPositionReferenceId,
        );

        if (referenceIndex < 0) {
          return editorList.length;
        }

        return createPositionMode === "after"
          ? referenceIndex + 1
          : referenceIndex;
      })()
    : -1;
  // The note at `index` in the editor's list, wrapping around the ends (only
  // the Note editor wraps; the Table screen keeps its clamps).
  function noteAtWrappedIndex(index: number): Note {
    const length = editorList.length;
    return editorList[((index % length) + length) % length];
  }
  const editorNavigation = (() => {
    if (creatingNote) {
      if (!editorList.length) {
        return { previous: null, next: null };
      }

      // The incoming Note would sit at `createSlotIndex`; "next" is the note
      // it lands before, or the first Note when it lands at the end.
      return {
        previous: noteAtWrappedIndex(createSlotIndex - 1).id,
        next: noteAtWrappedIndex(createSlotIndex).id,
      };
    }

    if (editingNoteIndex >= 0 && editorList.length > 1) {
      return {
        previous: noteAtWrappedIndex(editingNoteIndex - 1).id,
        next: noteAtWrappedIndex(editingNoteIndex + 1).id,
      };
    }

    return { previous: null, next: null };
  })();
  const previousEditingNoteId = editorNavigation.previous;
  const nextEditingNoteId = editorNavigation.next;
  const currentEditingNotePosition =
    editingNoteIndex >= 0 ? editingNoteIndex + 1 : null;
  const totalNotesInEditorList = editorList.length;

  // The note list encoded in a slideshow URL (filter + sort snapshot taken
  // when the slideshow was opened). Recomputed live so a cold-opened tab
  // (new tab, refresh, bookmark) rebuilds the same 1/6-style list instead
  // of falling back to the unfiltered collection order.
  const slideshowContextNotes = useMemo(() => {
    if (currentRoute.kind !== "slideshow") {
      return null;
    }

    if (!hasSlideshowContext(currentRoute)) {
      return null;
    }

    const contextConditions = conditionsFromRoute(currentRoute);
    const contextSortKey =
      currentRoute.slideshowSortKey &&
      validSortKeys.has(currentRoute.slideshowSortKey)
        ? currentRoute.slideshowSortKey
        : defaultSortKey;
    const contextSortDirection =
      currentRoute.slideshowSortDirection === "desc" ? "desc" : "asc";

    return applyNoteView(notes, {
      conditions: contextConditions,
      searchColumns: dataColumns,
      sortDirection: contextSortDirection,
      sortKey: contextSortKey,
    });
  }, [currentRoute, notes]);

  function navigateToTableRoute(
    nextRoute: TableRouteInput,
    { replace = false }: { replace?: boolean } = {},
  ) {
    const nextHash = buildTableHash(nextRoute);
    const nextUrl = `${location.pathname}${nextHash}`;
    navigate(nextUrl, { replace });
  }

  // Context carried on every slideshow URL: the filter+sort snapshot the
  // list was opened with. In-slideshow moves reuse the route's snapshot so
  // the list stays frozen; a fresh open snapshots the live table instead.
  function slideshowRouteContext(): TableSlideshowContext {
    if (
      currentRoute.kind === "slideshow" &&
      hasSlideshowContext(currentRoute)
    ) {
      return {
        slideshowCollectionId: currentRoute.slideshowCollectionId,
        slideshowConditions: currentRoute.slideshowConditions,
        slideshowSortDirection: currentRoute.slideshowSortDirection,
        slideshowSortKey: currentRoute.slideshowSortKey,
      };
    }

    return {
      slideshowCollectionId: Number.isInteger(collectionId)
        ? collectionId
        : null,
      slideshowConditions: conditions,
      slideshowSortDirection: sortDirection,
      slideshowSortKey: sortKey,
    };
  }

  // One shape for every slideshow URL: the context snapshot the list was
  // opened with, plus the optional overlay/preview state. Callers vary only
  // the Note and those flags, so the route is built in one place.
  function slideshowRoute(
    noteId: number | null,
    overrides: Partial<TableRoute> = {},
  ): TableRouteInput {
    return {
      kind: "slideshow",
      noteId,
      overlayCreate: false,
      overlayEdit: false,
      previewKind: null,
      ...slideshowRouteContext(),
      ...overrides,
    };
  }

  // The one place notes state is committed, so the "which collection do these
  // rows belong to" marker can never drift from the rows themselves.
  function showNotes(nextNotes: Note[], ownerCollectionId: number | null) {
    notesCollectionIdRef.current = ownerCollectionId;
    setNotes(nextNotes);
  }

  async function loadNotes() {
    if (!Number.isInteger(collectionId)) {
      showNotes([], null);
      return [];
    }

    const payload = await getNotes(collectionId);
    showNotes(payload.notes, collectionId);
    return payload.notes;
  }

  useEffect(() => {
    if (loadingCollections) {
      return;
    }

    if (!Number.isInteger(collectionId)) {
      setLoading(false);
      showNotes([], null);
      return;
    }

    let active = true;
    // The new collection's list has not landed yet. A route change renders
    // once with the new id and the previous collection's notes, and a reveal
    // must not read that stale list as the destination's.
    notesCollectionIdRef.current = null;
    setLoading(true);
    setLoadError("");

    getNotes(collectionId)
      .then((notesPayload) => {
        if (active) {
          showNotes(notesPayload.notes, collectionId);
        }
      })
      .catch((fetchError) => {
        if (!active) {
          return;
        }

        // An unreachable server or database is the shell's card, not this
        // table's: hand it up and paint no second "Couldn't load" panel, which
        // would hide the one recovery that also reconnects every other screen.
        if (reportConnectionFailure(fetchError?.reason)) {
          return;
        }

        setLoadError(fetchError.message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [collectionId, loadingCollections, loadAttempt]);

  function retryNotesLoad() {
    setLoadAttempt((attempt) => attempt + 1);
  }

  // The rail's collection badge is painted from the collections list, which is
  // only read at boot. This table owns the authoritative rows for the open
  // collection, so each landed list reports its size back: adding, deleting or
  // moving a note otherwise left the badge on its boot-time count. The owner
  // marker keeps a list left over from the previous collection from landing on
  // the new one during a switch.
  useEffect(() => {
    if (
      collectionId == null ||
      !Number.isInteger(collectionId) ||
      notesCollectionIdRef.current !== collectionId
    ) {
      return;
    }

    onNoteCountChange?.(collectionId, notes.length);
  }, [collectionId, notes, onNoteCountChange]);

  // A note that lands in another collection never appears in this table's
  // list, so the destination's badge is raised from the count the rail already
  // shows. The destination's own table reports the exact number when it loads.
  function bumpCollectionNoteCount(
    destinationCollectionId: number,
    delta: number,
  ) {
    const destination =
      collections?.find((entry) => entry.id === destinationCollectionId) ??
      null;

    if (destination) {
      onNoteCountChange?.(
        destinationCollectionId,
        Number(destination.note_count ?? 0) + delta,
      );
    }
  }

  // Filters reset only when the viewed collection actually changes. Route
  // changes (opening/closing the slideshow) leave them alone, and while a
  // slideshow URL with filter+sort context is open the URL owns them.
  useEffect(() => {
    resetColumnScroll();

    const route = currentRouteRef.current;

    if (route?.kind === "slideshow" && hasSlideshowContext(route)) {
      return;
    }

    setConditions([]);
    filterBarRef.current?.reset();
  }, [collectionId]);

  useEffect(() => {
    // Clearing the filters brings the whole table back: return the columns to
    // their start edge so the collector sees the widest table, not the pan
    // position that belonged to the filtered view.
    if (hadConditionsRef.current && !conditions.length) {
      resetColumnScroll();
    }

    hadConditionsRef.current = conditions.length > 0;
  }, [conditions]);

  useEffect(() => {
    if (!slideshowRouteActive || !slideshowNotes.length) {
      return;
    }

    setSlideshowNotes((current) => {
      if (!current.length) {
        return current;
      }

      const notesById = new Map(notes.map((note) => [note.id, note]));
      const nextNotes = current
        .map((note) => notesById.get(note.id))
        .filter((note): note is Note => Boolean(note));

      if (
        nextNotes.length === current.length &&
        nextNotes.every((note, index) => note === current[index])
      ) {
        return current;
      }

      return nextNotes;
    });
  }, [notes, slideshowNotes.length, slideshowRouteActive]);

  useEffect(() => {
    if (loading) {
      return;
    }

    if (currentRoute.kind === "table") {
      setSlideshowNotes([]);
      return;
    }

    if (currentRoute.kind === "create") {
      const createReferenceId =
        currentRoute.afterId ?? currentRoute.beforeId;

      if (
        createReferenceId &&
        !notes.some((note) => note.id === createReferenceId)
      ) {
        navigateToTableRoute({ kind: "create" }, { replace: true });
      }

      setSlideshowNotes([]);
      return;
    }

    if (currentRoute.kind === "edit") {
      if (!notes.some((note) => note.id === currentRoute.noteId)) {
        navigateToTableRoute(emptyTableRoute(), { replace: true });
        return;
      }

      setSlideshowNotes([]);
      return;
    }

    const hasSlideshowUrlContext = hasSlideshowContext(currentRoute);
    // A slideshow URL carrying filter+sort context rebuilds that exact list,
    // so a new tab, refresh, or bookmark keeps the same 1/N position. Without
    // context the slideshow walks the table's own order: filters start empty
    // and the sort is the collection's saved one.
    const baseNotes = hasSlideshowUrlContext
      ? (slideshowContextNotes ?? [])
      : orderedNotes;

    const targetIndex = baseNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );

    if (targetIndex < 0) {
      const pendingLanding = pendingSlideshowLandingRef.current;

      // A delete that removed this route's note recorded where to land. The
      // route itself is intentionally still on the removed note for the render
      // this effect runs for, so consume the intent instead of treating the
      // hand-off as a vanished slide.
      if (pendingLanding && pendingLanding.removedId === currentRoute.noteId) {
        pendingSlideshowLandingRef.current = null;
        navigateToTableRoute(
          pendingLanding.landingId == null
            ? emptyTableRoute()
            : slideshowRoute(pendingLanding.landingId),
          { replace: true },
        );
        return;
      }

      navigateToTableRoute(emptyTableRoute(), { replace: true });
      return;
    }

    setSlideshowNotes((current) => {
      if (
        current.length === baseNotes.length &&
        current.every((note, index) => note.id === baseNotes[index]?.id)
      ) {
        return current;
      }

      return baseNotes;
    });

    if (
      currentRoute.previewKind &&
      !validPreviewKinds.has(currentRoute.previewKind)
    ) {
      navigateToTableRoute(
        {
          kind: "slideshow",
          noteId: currentRoute.noteId,
          overlayCreate: currentRoute.overlayCreate,
          overlayEdit: currentRoute.overlayEdit,
          previewKind: null,
          slideshowCollectionId: currentRoute.slideshowCollectionId,
          slideshowConditions: currentRoute.slideshowConditions,
          slideshowSortDirection: currentRoute.slideshowSortDirection,
          slideshowSortKey: currentRoute.slideshowSortKey,
        },
        { replace: true },
      );
    }
  }, [
    collectionId,
    currentRoute,
    loading,
    notes,
    orderedNotes,
    slideshowContextNotes,
    slideshowNotes.length,
  ]);

  useEffect(() => {
    if (!editorOverlayOpen) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      // While a confirmation is open, Escape belongs to the dialog.
      if (confirmOpenRef.current) {
        return;
      }

      // A focused field gets the first Escape: blurring it keeps the user in
      // the editor, so closing the screen takes a second press.
      const activeElement = document.activeElement;

      // The editor's Image popover is a layer above the editor and owns
      // Escape while it is open, whoever holds focus: the press must close
      // the preview rather than the draft underneath.
      if (editorImagePreviewOpenRef.current) {
        return;
      }

      const fieldFocused =
        isEditableElement(activeElement) &&
        editorOverlayRef.current?.contains(activeElement);

      if (fieldFocused && activeElement instanceof HTMLElement) {
        activeElement.blur();
        return;
      }

      guardEditorExit(() => closeEditorRef.current?.());
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [editorOverlayOpen]);

  useEffect(() => {
    if (!editorOverlayOpen) {
      return undefined;
    }

    const frameId = window.requestAnimationFrame(() => {
      if (editorOverlayRef.current) {
        editorOverlayRef.current.scrollTop = 0;
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [editorOverlayOpen]);

  const hasActiveFilters = conditions.length > 0;
  // Permanent columns are always rendered; a hideable column is rendered only
  // while the collector's per-collection choice includes it.
  const visibleColumns = useMemo(
    () =>
      tableColumns.filter(
        (column) =>
          !column.hideable || visibleColumnKeys.includes(column.key),
      ),
    [visibleColumnKeys],
  );
  // The one field column that must stay visible: once it is alone, its
  // checkbox is disabled so the collector cannot reduce the table to
  // identity columns only.
  const lastVisibleDataColumnKey = useMemo(() => {
    const visibleDataKeys = hideableDataColumns
      .filter((column) => visibleColumnKeys.includes(column.key))
      .map((column) => column.key);

    return visibleDataKeys.length === 1 ? visibleDataKeys[0] : null;
  }, [visibleColumnKeys]);
  // The table controller is shared with the All notes screen: cursor, find,
  // column geometry, the pan gesture and the row models all live in one hook.
  const table = useNotesTable({
    allRows: notes,
    columns: visibleColumns,
    conditions: deferredConditions,
    hasActiveFilters,
    indexRows: orderedNotes,
    measureDeps: [loading, loadError],
    onFocusAnchor: focusTableAnchor,
    onPanEnd: () => {
      // A pan captures the pointer to the scroller, so the row's mouseup may
      // never run. Reset here so a stale press flag cannot suppress a later
      // keyboard paint.
      mouseFocusSuppressRef.current = false;
    },
    onSearchAll: clearFiltersAndResetDraft,
    resetKey: collectionId,
    rows: deferredOrderedNotes,
    searchColumns,
  }) as NotesTableController;
  const {
    columnPan: {
      columnPanAvailable,
      panColumnsBy,
      panColumnsToEdge,
      resetColumnScroll,
      scrollHandlers,
      syncColumnScroll,
    },
    cursor,
    find,
    rowModelsByNoteId,
  } = table;
  const {
    activeNoteId,
    focusRowByNoteId,
    focusedRowIdRef,
    moveRowFocus: moveCursorFocus,
    pageRows: pageCursor,
    rowElementMapRef,
    rowVirtualizer,
    scrollRef: tableScrollRef,
    setActiveNoteId,
  } = cursor;
  const clearRowCursor = useCallback(() => {
    // The keyboard cursor is focus memory plus paint: both must drop
    // together so the highlight can never outlive its focus target or
    // vice versa. The last-focused-row memory is deliberately left alone —
    // it is what lets the editor overlay hand the cursor back on close.
    focusedRowIdRef.current = null;
    setActiveNoteId(null);
  }, [focusedRowIdRef, setActiveNoteId]);
  const isDefaultOrder =
    sortKey === defaultSortKey && sortDirection === "asc";
  // Follow the painted view: flipping the drag handles off in the urgent
  // render would repaint every old row before the filtered list lands. This is
  // the view fact behind the grips: does the current view have a manual order
  // to show at all?
  const reorderRail = !deferredConditions.length && isDefaultOrder;
  // The footer names the reorder action only while the grips are on screen.
  // When the view has no manual order to show, it names what is in the way
  // instead of pointing at handles that are not there. An empty view has
  // nothing to reorder, so it names nothing at all, whatever the sort.
  const reorderHint = !deferredOrderedNotes.length
    ? null
    : reorderRail
      ? "Drag the handle or press Alt+Up/Down to reorder"
      : deferredConditions.length
        ? "Clear filters to reorder"
        : `Sort by ${getTableColumn(defaultSortKey)?.label ?? "#"} ascending to reorder`;

  const {
    announceReorder,
    announceReorderBlock,
    canReorder,
    handleKeyboardReorder,
    handleReorder,
    handleRowReorder,
    handleSelectionReorder,
    handleUndoReorder,
    reorderAnnouncement,
    reorderLoading,
    reorderSaveInFlightRef,
    reorderUndo,
    reorderUndoAvailable,
  } = useTableReorder({
    collectionId,
    focusRowByNoteId,
    focusedRowIdRef,
    notes,
    notesCollectionIdRef,
    notesRef,
    reorderRail,
    selectedIdsRef,
    setActionError,
    setNotes,
  });
  // The bulk bar and Alt+Up/Down share one unit: the whole selection when it
  // is contiguous, nothing when it has gaps. The run stays computed while an
  // order save is in flight so the bar's arrows never unmount under focus.
  const selectionReorderRun = useMemo(
    () => (reorderRail ? selectedRunFor(notes, selectedIdSet) : null),
    [notes, reorderRail, selectedIdSet],
  );
  // Reset view only undoes view state; the column choice is structure and
  // stays put, so it must not offer a reset that would change nothing.
  const canResetView = useMemo(
    () =>
      hasActiveFilters ||
      sortKey !== defaultSortKey ||
      sortDirection !== "asc" ||
      selectedIds.length > 0,
    [hasActiveFilters, selectedIds, sortDirection, sortKey],
  );
  const rowHandlers = useMemo(() => {
    const invoke =
      (name: keyof RowHandlers) =>
      (...args: unknown[]) => {
        const handler = rowHandlerImplRef.current?.[name] as
          | ((...params: unknown[]) => void)
          | undefined;

        handler?.(...args);
      };

    // Drag-and-drop feedback is added by TableRows.jsx, which owns it.
    return {
      onActionsRef: invoke("onActionsRef"),
      onApplyTagFilter: invoke("onApplyTagFilter"),
      onCopyNote: invoke("onCopyNote"),
      onDeleteNote: invoke("onDeleteNote"),
      onEditNote: invoke("onEditNote"),
      onInsertNoteAfter: invoke("onInsertNoteAfter"),
      onMoveNote: invoke("onMoveNote"),
      onOpenNote: invoke("onOpenNote"),
      onReorderNote: invoke("onReorderNote"),
      onRowBlur: invoke("onRowBlur"),
      onRowClick: invoke("onRowClick"),
      onRowElement: invoke("onRowElement"),
      onRowFocus: invoke("onRowFocus"),
      onRowKeyDown: invoke("onRowKeyDown"),
      onRowMouseDown: invoke("onRowMouseDown"),
      onRowMouseUp: invoke("onRowMouseUp"),
      onThumbElement: invoke("onThumbElement"),
      onThumbEnter: invoke("onThumbEnter"),
      onThumbLeave: invoke("onThumbLeave"),
      onToggleSelection: invoke("onToggleSelection"),
    };
  }, []);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate =
        someVisibleSelected && !allVisibleSelected;
    }
  }, [allVisibleSelected, someVisibleSelected]);

  useEffect(() => {
    const saved = savedTableViewRef.current;
    const switchedCollection = saved.collectionId !== collectionId;
    const unchanged = saved.tableView === tableView;

    savedTableViewRef.current = { collectionId, tableView };

    // The first load and a collection switch adopt what storage already says;
    // only a user change is written back. That keeps a slideshow link's sort
    // from rewriting the collection's saved one.
    if (switchedCollection || unchanged || collectionId == null) {
      return;
    }

    saveTableState(collectionId, tableView);
  }, [collectionId, tableView]);

  useEffect(() => {
    rowVirtualizer.scrollToOffset(0);
  }, [conditions, rowVirtualizer, sortDirection, sortKey]);

  // Switching collections opens a fresh table view at its first fields and
  // first rows, not where the previous collection was left. The notes load
  // unmounts the scrollers, so a reset issued before the remount is lost —
  // reset again once the new table has mounted (loading false).
  useEffect(() => {
    if (loading) {
      return;
    }

    resetColumnScroll();

    if (tableScrollRef.current) {
      tableScrollRef.current.scrollTop = 0;
    }

    rowVirtualizer.scrollToOffset(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectionId, loading]);

  useEffect(() => {
    // A changed filter or sort produces a new row order: drop any keyboard
    // focus target from the previous order (including a not-yet-landed
    // virtualized focus) so the next ArrowDown starts at the first row of
    // the new order. The active-row cue belongs to the old order too, and so
    // do the last-focused-row memory and any focus still waiting on a list
    // change: they name rows of the old order. A collection switch is a new
    // order too.
    cursor.cancelPendingFocus();
    deferredRowFocusNoteIdRef.current = null;
    deferredAnchorFocusRef.current = false;
    pendingSlideshowLandingRef.current = null;
    editorCloseFocusRef.current = null;
    lastRowFocusNoteIdRef.current = null;
    clearRowCursor();
  }, [clearRowCursor, collectionId, conditions, sortDirection, sortKey]);

  useEffect(() => {
    // Land a focus request that was made while the list was still settling.
    // The note is looked up instead of focused at request time because a
    // create appends it and a delete removes a neighbour, and neither is in
    // the list on the render that started the request.
    const noteId = deferredRowFocusNoteIdRef.current;

    if (noteId != null) {
      deferredRowFocusNoteIdRef.current = null;

      if (orderedNotes.some((note) => note.id === noteId)) {
        focusRowByNoteId(noteId);
      } else if (!orderedNotes.length) {
        // The request named a note that left the view (moved to another
        // collection, fell out of the filter) and took the last row with it:
        // there is no row to land on, so use the anchor rather than <body>.
        focusTableAnchor();
      }
      return;
    }

    // A delete that emptied the view asked for the anchor, but the editor
    // overlay was still mounted (and inert) when it made the request; land it
    // now that the list has settled.
    if (deferredAnchorFocusRef.current) {
      deferredAnchorFocusRef.current = false;
      focusTableAnchor();
    }
    // `focusRowByNoteId` reads the list of the render it runs in, so it must
    // not be a dependency: including it would fire this on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedNotes]);

  // Reveal the notes handed over by a move or a create in another collection
  // once this table's own rows have landed. It deliberately runs after the
  // collection-switch reset above: that reset is how the new collection opens
  // at the top, and a reveal issued earlier is undone before its row mounts.
  useEffect(() => {
    const pendingIds = pendingHighlightNoteIdsRef.current;

    if (
      !pendingIds ||
      loading ||
      rowsPending ||
      notesCollectionIdRef.current !== collectionId
    ) {
      return;
    }

    const presentIds = pendingIds.filter((noteId) =>
      orderedNotes.some((note) => note.id === noteId),
    );

    if (!presentIds.length) {
      // The destination settled without these notes (deleted by someone else,
      // or moved on again). Drop the hand-off rather than let a later reload
      // in this collection scroll to rows the collector did not just move.
      pendingHighlightNoteIdsRef.current = null;
      return;
    }

    pendingHighlightNoteIdsRef.current = null;

    // Pinning the first moved note to the top shows the whole moved block;
    // scrolling just far enough would stop with the first row at the bottom
    // edge and the rest below it. Near the end of the list the scroller
    // clamps, which still leaves the block in view.
    const frameId = window.requestAnimationFrame(() => {
      focusRowByNoteId(presentIds[0], { pinToTop: true });
    });

    return () => window.cancelAnimationFrame(frameId);
    // `focusRowByNoteId` reads the painted list of the render it runs in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, orderedNotes, rowsPending]);

  useEffect(() => {
    if (!thumbPreviewState) {
      return undefined;
    }

    const previewNoteId = thumbPreviewState.noteId;
    const scroller = tableScrollRef.current;

    if (!scroller) {
      return undefined;
    }

    const scrollerElement = scroller;

    // The preview hangs beside the thumbnail. It is 138px tall against a 45px
    // row, so it is nudged up or down to stay inside the rows area instead of
    // running under the header or past the last row. It is one portal-hosted
    // bubble for the whole table, not a hidden node in every row.
    function updateThumbPreviewPosition() {
      const thumbElement =
        thumbPreviewElementMapRef.current.get(previewNoteId);

      if (!thumbElement) {
        setThumbPreviewState(null);
        return;
      }

      const scrollerBounds = scrollerElement.getBoundingClientRect();
      const thumbBounds = thumbElement.getBoundingClientRect();
      const headerBottom =
        scrollerElement.querySelector("thead")?.getBoundingClientRect()
          .bottom ?? scrollerBounds.top;
      const previewHeight = 138;
      const previewWidth = 226;
      const desiredTop =
        thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2;
      const minTop = Math.max(scrollerBounds.top + 8, headerBottom + 8);
      const maxTop = scrollerBounds.bottom - previewHeight - 8;
      const top = Math.round(Math.min(Math.max(desiredTop, minTop), maxTop));
      const left = Math.round(
        Math.min(thumbBounds.right + 12, window.innerWidth - previewWidth - 8),
      );

      setThumbPreviewState((current) =>
        current && current.noteId === previewNoteId
          ? current.top === top && current.left === left
            ? current
            : { ...current, top, left }
          : current,
      );
    }

    updateThumbPreviewPosition();
    scroller.addEventListener("scroll", updateThumbPreviewPosition, {
      passive: true,
    });
    window.addEventListener("resize", updateThumbPreviewPosition);

    return () => {
      scroller.removeEventListener("scroll", updateThumbPreviewPosition);
      window.removeEventListener("resize", updateThumbPreviewPosition);
    };
  }, [thumbPreviewState]);

  useEffect(() => {
    if (!slideshowRouteActive && focusRestoreNoteIdRef.current != null) {
      const noteId = focusRestoreNoteIdRef.current;
      focusRestoreNoteIdRef.current = null;
      focusRowByNoteId(noteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideshowRouteActive]);

  useLayoutEffect(() => {
    // The close hand-off waits for the commit that unmounts the overlay
    // (and clears the table's `inert`): a focus call made while `closeEditor`
    // is still running lands in the inert subtree and is refused, which would
    // leave the painted cursor without real focus and swallow the next Space.
    if (editorOverlayOpen || slideshowRouteActive) {
      return;
    }

    const request = editorCloseFocusRef.current;

    if (!request) {
      return;
    }

    editorCloseFocusRef.current = null;

    if (request.noteId == null) {
      focusTableAnchor();
    } else {
      focusRowByNoteId(request.noteId);
    }
    // `focusRowByNoteId` reads the painted list of the render it runs in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorOverlayOpen, slideshowRouteActive]);

  useEffect(() => {
    // Unmounting a focused row fires no blur event: the browser drops focus
    // to <body> and the keyboard cursor would silently die. When focus lands
    // anywhere that is not a table row, drop the active-row cue and its
    // focus memory so the highlight cannot go stale. Focus on <body> (the
    // unmount case) is deliberately ignored here — the row ref callback
    // reclaims focus when the active row remounts.
    function handleFocusIn(event: FocusEvent) {
      if (!(event.target instanceof HTMLElement)) {
        return;
      }

      if (event.target.closest(".table-bulk-bar")) {
        // The selection bar is part of the row's tab cycle: focusing it
        // must keep the row cursor (and the remembered exit target) alive.
        return;
      }

      if (event.target.closest("#app-sidebar")) {
        // The sidebar is opened with "b" from the row cursor. Keep that
        // cursor lit while the rail is on screen; focus moving anywhere else
        // still clears it below.
        return;
      }

      // Any focus move that is not one of the arming actions (a selection
      // change or a keyboard row move) cancels a pending Tab-to-bar jump.
      selectionTabArmedRef.current = false;

      if (event.target !== tableFocusAnchorRef.current) {
        // Any other focus target ends the "resume after Escape" intent.
        escapeResumeNoteIdRef.current = null;
      }

      if (event.target.closest("tr.table-row-link")) {
        return;
      }

      if (
        document.activeElement === document.body ||
        event.target === document.body
      ) {
        return;
      }

      clearRowCursor();
    }

    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [clearRowCursor]);

  // The window-level shortcuts live in one hook: the screen passes the view it
  // owns, the handler decides which surface a key belongs to.
  useTableShortcuts({
    activeNoteId,
    announceReorderBlock,
    bulkBarRef,
    cancelCollectionRename,
    canReorder,
    clearRowCursor,
    clearSelection,
    collection,
    collectionId,
    confirmOpenRef,
    editorOverlayOpen,
    escapeResumeNoteIdRef,
    findHandleShortcut: find.handleShortcut,
    focusFilterBar: () => filterBarRef.current?.focus(),
    focusRowByNoteId,
    focusTableAnchor,
    focusedRowIdRef,
    handleCopyNoteDetails,
    handleDeleteNote,
    handleKeyboardReorder,
    hasActiveFilters,
    isCollectionEditing,
    isNewCollection,
    moveRowFocus,
    noCollections,
    onCancelCollectionEdit,
    openCreateNote,
    openCreateNoteAfter,
    openEditor,
    openSlideshow,
    orderedNotes,
    pageTable,
    panColumnsBy,
    panColumnsToEdge,
    renamingCollection,
    reorderHint,
    reorderRail,
    reorderSaveInFlightRef,
    reorderTrigger: rowVirtualizer,
    rowActionsMenuMapRef,
    rowElementMapRef,
    savingCollectionRename,
    selectAllRef,
    selectedIdsRef,
    selectionTabArmedRef,
    setConditions,
    setShowShortcutsHelp,
    showShortcutsHelp,
    slideshowRouteActive,
    startCollectionRename,
    tableFocusAnchorRef,
    tableScreenRef,
    tableShellRef,
  });

  function handleConditionsChange(next: ConditionsUpdater) {
    setConditions(next);
  }

  function clearFiltersAndResetDraft() {
    setConditions([]);
    filterBarRef.current?.reset();
  }

  function resetTableState() {
    clearFiltersAndResetDraft();
    // Columns are structure, not view state: Reset view restores the default
    // order but leaves the collector's column choice alone.
    const defaults = defaultTableState();
    setTableView((current) => ({
      ...current,
      sortKey: defaults.sortKey,
      sortDirection: defaults.sortDirection,
    }));
    setSelectedIds([]);
  }

  function clearAllFilters() {
    setConditions([]);
  }

  function removeFieldConditions(field: string) {
    setConditions((current) =>
      current.filter((condition) => condition.field !== field),
    );
  }

  function applyTagFilter(
    tagName: string,
    { replace = false }: { replace?: boolean } = {},
  ) {
    setConditions((current) =>
      addTagCondition(current, tagName, { replace }),
    );

    resetColumnScroll();
  }

  function showThumbPreview(noteId: number) {
    setThumbPreviewState({ noteId, top: null, left: null });
  }

  function hideThumbPreview(noteId: number) {
    setThumbPreviewState((current) =>
      current?.noteId === noteId ? null : current,
    );
  }

  function toggleColumnVisibility(key: string) {
    if (!visibleColumnKeys.includes(key)) {
      const restoredColumns = hideableColumnKeys.filter(
        (currentKey) =>
          currentKey === key || visibleColumnKeys.includes(currentKey),
      );

      setTableView((current) => ({
        ...current,
        visibleColumnKeys: restoredColumns,
      }));
      return;
    }

    // Never leave the table with no field column at all: the permanent
    // identity columns alone cannot be read as data.
    const remaining = visibleColumnKeys.filter(
      (currentKey) => currentKey !== key,
    );

    if (!keepsADataColumn(remaining)) {
      return;
    }

    // A hidden column must not keep hiding rows: drop its chips with it. The
    // filter bar notices the field left its options and falls back to default.
    removeFieldConditions(key);

    let nextSortKey = sortKey;
    let nextSortDirection = sortDirection;

    if (sortKey === key) {
      // The sorted column is about to disappear. Fall back to the first
      // still-rendered sortable column (the display-order `id` when it is
      // visible) so the active sort is always one of the rendered headers.
      const remainingVisible = tableColumns.filter(
        (column) => !column.hideable || remaining.includes(column.key),
      );
      const nextSortColumn =
        remainingVisible.find((column) => column.sortable) ??
        getTableColumn(defaultSortKey);

      nextSortKey = nextSortColumn?.key ?? defaultSortKey;
      nextSortDirection = "asc";
    }

    setTableView((current) => ({
      ...current,
      sortKey: nextSortKey,
      sortDirection: nextSortDirection,
      visibleColumnKeys: remaining,
    }));
  }

  function toggleSort(key: string) {
    setTableView((current) => ({
      ...current,
      sortKey: key,
      sortDirection:
        current.sortKey === key && current.sortDirection === "asc"
          ? "desc"
          : "asc",
    }));
  }

  function openSlideshow(startId?: number | null) {
    setActionError("");
    setActiveNoteId(null);
    const noteId = startId ?? orderedNotes[0]?.id ?? null;

    if (!noteId) {
      return;
    }

    navigateToTableRoute(slideshowRoute(noteId));
  }

  function closeSlideshow() {
    focusRestoreNoteIdRef.current = currentRoute.noteId;
    setActiveNoteId(currentRoute.noteId);
    resetColumnScroll();
    navigateToTableRoute(emptyTableRoute(), { replace: true });
  }

  function focusTableAnchor() {
    // With no rows left there is no row to land on. Keeping focus on the
    // anchor rather than letting it fall to <body> preserves the table's
    // Escape and Tab behaviour.
    tableFocusAnchorRef.current?.focus({ preventScroll: true });
  }

  function landFocusAfterDelete({ rowNoteId, emptiesView }: DeleteFocus) {
    if (rowNoteId != null) {
      deferredRowFocusNoteIdRef.current = rowNoteId;
    } else if (emptiesView) {
      deferredAnchorFocusRef.current = true;
    }
  }

  // The row a bar exit returns to: the live keyboard cursor when it still
  // exists, otherwise the row selected most recently (the end of the
  // selection array, which is also the checkbox the user touched last).
  function bulkBarExitNoteId() {
    if (
      activeNoteId != null &&
      orderedNotes.some((note) => note.id === activeNoteId)
    ) {
      return activeNoteId;
    }

    const ids = selectedIdsRef.current;
    return ids.length ? ids[ids.length - 1] : null;
  }

  function focusRowControlByNoteId(
    noteId: number | null,
    selector: string,
    after?: () => void,
  ) {
    if (noteId == null || !orderedNotes.some((note) => note.id === noteId)) {
      focusTableAnchor();
      return;
    }

    // A mounted row focuses its control at once; a virtualized one scrolls in
    // and lets the row ref callback finish the focus when it mounts.
    cursor.requestFocus(noteId, { after, selector });
  }

  function focusRowCheckboxByNoteId(noteId: number | null) {
    focusRowControlByNoteId(noteId, 'input[type="checkbox"]');
  }

  function focusRowActionsButtonByNoteId(noteId: number | null) {
    focusRowControlByNoteId(noteId, 'button[aria-haspopup="menu"]');
  }

  function moveRowFocus(
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ) {
    return moveCursorFocus(offset, {
      onAfterFocus,
      onBeforeFirst: () => filterBarRef.current?.focus(),
    });
  }

  function pageTable(
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ) {
    return pageCursor(direction, { onAfterFocus });
  }

  function openEditor(noteId: number) {
    setActionError("");

    if (slideshowRouteActive) {
      navigateToTableRoute(
        slideshowRoute(noteId, {
          overlayEdit: true,
          previewKind: currentRoute.previewKind,
        }),
      );
      return;
    }

    navigateToTableRoute({ kind: "edit", noteId });
  }

  function openCreateNote() {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute({ kind: "create", beforeId: null });
  }

  function openCreateNoteBefore(referenceNoteId: number) {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute({ kind: "create", beforeId: referenceNoteId });
  }

  // The create route carries the exact placement the user picked: "after" for
  // Insert note below (and the `a` shortcut), "before" for Add before. The
  // Position selector in the Note editor shows that same relationship rather
  // than translating it into a different reference note.
  function openCreateNoteAfter(referenceNoteId: number) {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute({ kind: "create", afterId: referenceNoteId });
  }

  function openCreateNoteOverSlideshow(referenceNoteId: number) {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute(
      slideshowRoute(referenceNoteId, { overlayCreate: true }),
    );
  }

  // Guarded exits share one prompt: navigating to another Note and closing
  // the editor both throw away whatever the form holds, so both ask the same
  // question. "Keep editing" is the default, and the copy names what is
  // about to be lost.
  function guardEditorExit(action: () => void) {
    if (confirmOpenRef.current) {
      return;
    }

    if (!editorDirtyRef.current) {
      action();
      return;
    }

    const route = currentRouteRef.current ?? emptyTableRoute();
    const isCreate = isCreateRoute(route);
    requestConfirmation({
      title: isCreate ? "Discard new note?" : "Discard changes?",
      body: isCreate
        ? "Your new note will be lost."
        : "Your changes will be lost.",
      cancelLabel: "Keep editing",
      confirmLabel: "Discard",
    }).then((confirmed) => {
      if (confirmed) {
        action();
      }
    });
  }

  function jumpEditorToPosition(position: number) {
    const target = editorList[position - 1];

    if (!target) {
      return;
    }

    guardEditorExit(() => navigateToAdjacentEdit(target.id));
  }

  function editorCloseFocusNoteId() {
    // An edit shows the note it is acting on, including after stepping
    // through notes with the previous/next arrows. A create has no note of
    // its own, so it returns to the row the user was on. Either way, a
    // target that no longer exists (moved to another collection, filtered
    // out) falls back to the first row.
    const preferred = editingNoteId ?? lastRowFocusNoteIdRef.current;

    if (
      preferred != null &&
      orderedNotes.some((note) => note.id === preferred)
    ) {
      return preferred;
    }

    return orderedNotes[0]?.id ?? null;
  }

  function closeEditor() {
    editorDirtyRef.current = false;

    if (slideshowRouteActive) {
      navigateToTableRoute(
        slideshowRoute(currentRoute.noteId, {
          previewKind: currentRoute.previewKind,
        }),
        { replace: true },
      );
      return;
    }

    // The overlay is about to unmount, so the cursor has to be handed back:
    // record the row now and let the overlay effect focus it once the table is
    // no longer inert. Focusing here would be refused and leave <body> active.
    editorCloseFocusRef.current = { noteId: editorCloseFocusNoteId() };
    navigateToTableRoute(emptyTableRoute(), { replace: true });
  }

  closeEditorRef.current = closeEditor;

  function resetEditorOverlayScroll() {
    if (editorOverlayRef.current) {
      editorOverlayRef.current.scrollTop = 0;
    }
  }

  function navigateToAdjacentEdit(nextNoteId: number | null) {
    if (!nextNoteId) {
      return;
    }

    editorDirtyRef.current = false;

    if (slideshowRouteActive) {
      navigateToTableRoute(
        slideshowRoute(nextNoteId, {
          overlayEdit: true,
          previewKind: currentRoute.previewKind,
        }),
        { replace: true },
      );
      return;
    }

    navigateToTableRoute(
      { kind: "edit", noteId: nextNoteId },
      { replace: true },
    );
  }

  function handleSaveEditedNote(
    updatedNote: Note,
    reorderedNotes: Note[] | null,
    movedToCollection: Collection | null | undefined,
    intent: "return" | "stay" = "return",
    toastMessage: string | null = null,
  ) {
    editorDirtyRef.current = false;

    if (movedToCollection) {
      // The note now belongs to a different collection — it no longer
      // belongs in this view, so drop it instead of merging it in.
      // Renumber like a delete: the backend closes the source gap the same
      // way, so the ID column must not keep stale values.
      setNotes((current) => dropNoteAndRenumber(current, updatedNote.id));
      setSelectedIds((current) =>
        current.filter((id) => id !== updatedNote.id),
      );
      setSlideshowNotes((current) =>
        dropNoteAndRenumber(current, updatedNote.id),
      );
      toastRef.current?.show(
        toastMessage ?? `Moved to ${movedToCollection.name}.`,
      );
    } else if (reorderedNotes) {
      setNotes(reorderedNotes);
      setSlideshowNotes((current) => {
        if (!current.length) {
          return current;
        }

        const slideshowIds = new Set(current.map((note) => note.id));
        return reorderedNotes.filter((note) => slideshowIds.has(note.id));
      });
    } else {
      setNotes((current) => {
        const noteExists = current.some((note) => note.id === updatedNote.id);

        if (noteExists) {
          return current.map((note) =>
            note.id === updatedNote.id ? updatedNote : note,
          );
        }

        return [...current, updatedNote];
      });
      setSlideshowNotes((current) => {
        if (!current.length) {
          return current;
        }

        const noteExists = current.some((note) => note.id === updatedNote.id);
        if (!noteExists) return current;

        return current.map((note) =>
          note.id === updatedNote.id ? updatedNote : note,
        );
      });
    }

    // Save and stay keeps the editor open on the saved Note: a create
    // switches into edit mode on the Note it just made, rather than clearing
    // the form, so another Note is one "Add" away.
    if (intent === "stay" && !movedToCollection) {
      if (slideshowRouteActive) {
        navigateToTableRoute(
          slideshowRoute(updatedNote.id, {
            overlayEdit: true,
            previewKind: currentRoute.previewKind,
          }),
          { replace: true },
        );
      } else {
        navigateToTableRoute(
          { kind: "edit", noteId: updatedNote.id },
          { replace: true },
        );
      }
      return;
    }

    if (!movedToCollection && slideshowRouteActive) {
      navigateToTableRoute(
        slideshowRoute(updatedNote.id, {
          previewKind: currentRoute.previewKind,
        }),
        { replace: true },
      );
      return;
    }

    // A saved note is the row to return to: a create appends it, an edit
    // replaces it in place (possibly at a new sort position). When the save
    // took the note out of this view — moved to another collection, or it
    // fell out of the filter — the request is dropped, unless it emptied the
    // view, in which case the deferred focus falls back to the anchor.
    deferredRowFocusNoteIdRef.current = updatedNote.id;

    navigateToTableRoute(emptyTableRoute(), { replace: true });
  }

  function openMoveDialog(noteIds: number[]) {
    if (!canMoveNotes || !noteIds.length) {
      return;
    }

    setActionError("");
    setMoveRequest({ noteIds });
  }

  function openMoveForSelection() {
    // The dialog moves the selection in the order the table shows it, not in
    // the order the checkboxes were ticked.
    const selected = new Set(selectedIdsRef.current);
    openMoveDialog(
      orderedNotes
        .filter((note) => selected.has(note.id))
        .map((note) => note.id),
    );
  }

  function openMoveForNote(noteId: number) {
    openMoveDialog([noteId]);
  }

  function openTagsPanel() {
    setTagVocabulary([]);
    setTagVocabularyError("");
    setTagsError("");
    // One anchored panel at a time: the bar can carry two now, and stacking
    // them would hide the table they both describe.
    setOwnershipOpen(false);
    setOwnershipError("");
    setTagsOpen(true);
  }

  function closeTagsPanel() {
    setTagsOpen(false);
    setTagsError("");
    requestAnimationFrame(() => bulkTagsButtonRef.current?.focus());
  }

  function toggleTagsPanel() {
    if (tagsOpen) {
      closeTagsPanel();
      return;
    }

    openTagsPanel();
  }

  function openOwnershipPanel() {
    setOwnershipError("");
    setTagsOpen(false);
    setTagsError("");
    setOwnershipOpen(true);
  }

  function closeOwnershipPanel() {
    setOwnershipOpen(false);
    setOwnershipError("");
    requestAnimationFrame(() => bulkOwnershipButtonRef.current?.focus());
  }

  function toggleOwnershipPanel() {
    if (ownershipOpen) {
      closeOwnershipPanel();
      return;
    }

    openOwnershipPanel();
  }

  async function applyTags({
    add,
    remove,
  }: {
    add: string[];
    remove: string[];
  }) {
    if (
      collectionId == null ||
      tagsSaving ||
      (!add.length && !remove.length)
    ) {
      return;
    }

    const noteIds = selectedNotes.map((note) => note.id);
    setTagsError("");
    setTagsSaving(true);

    try {
      await updateNotesTags(collectionId, noteIds, add, remove);
    } catch (actionError) {
      // Keep the panel and its staged lists so the collector can retry without
      // rebuilding the change.
      setTagsError((actionError as ApiError).message);
      setTagsSaving(false);
      return;
    }

    try {
      // Repaint from the server rather than patching the rows locally: the
      // request may have created Tags this table has never seen.
      await loadNotes();
    } catch (loadFailure) {
      // The write landed; a failed repaint must not read as a failed write.
      setActionError((loadFailure as ApiError).message);
    }

    setTagsOpen(false);
    setTagsSaving(false);
    toastRef.current?.show(
      `Tags updated on ${noteIds.length} note${noteIds.length === 1 ? "" : "s"}`,
    );
    requestAnimationFrame(() => bulkTagsButtonRef.current?.focus());
  }

  async function applyOwnership(owned: boolean) {
    if (ownershipSaving || collectionId == null) {
      return;
    }

    const noteIds = selectedNotes.map((note) => note.id);

    if (!noteIds.length) {
      return;
    }

    setActionError("");
    setOwnershipError("");
    setOwnershipSaving(true);

    try {
      await updateNotesOwned(collectionId, noteIds, owned);
    } catch (actionError) {
      // Keep the panel and its staged choice so the collector can retry.
      setOwnershipError((actionError as ApiError).message);
      setOwnershipSaving(false);
      return;
    }

    try {
      // Repaint from the server so the rows carry the flag the write landed,
      // not just the one the panel asked for.
      await loadNotes();
    } catch (loadFailure) {
      // The write landed; a failed repaint must not read as a failed write.
      setActionError((loadFailure as ApiError).message);
    }

    setOwnershipOpen(false);
    setOwnershipSaving(false);
    toastRef.current?.show(
      `Marked ${noteIds.length} note${noteIds.length === 1 ? "" : "s"} as ${owned ? "owned" : "unowned"}`,
    );
    requestAnimationFrame(() => bulkOwnershipButtonRef.current?.focus());
  }

  async function handleClearAllTags(tagNames: string[]) {
    if (tagsSaving || !tagNames.length) {
      return;
    }

    // The dialog is modal but the selection that opened it is not frozen:
    // abort if it changed underneath, rather than wiping Tags from rows the
    // collector no longer has selected.
    const expectedIds = selectedNotes.map((note) => note.id).join(",");
    const confirmed = await requestConfirmation({
      title: `Remove all tags from ${selectedNotes.length} note${selectedNotes.length === 1 ? "" : "s"}?`,
      body: "Every selected note loses every tag.",
      confirmLabel: "Remove all tags",
    });

    if (confirmed && selectedIdsRef.current.join(",") === expectedIds) {
      await applyTags({ add: [], remove: tagNames });
    }
  }

  // A move that stays on this table: the rows are gone, so the selection goes
  // with them, and the toast names the destination. A same-collection no-op
  // passes no ids, so nothing leaves the table.
  function handleMoveStayed(
    message: ReactNode | null,
    movedIds: number[] = [],
  ) {
    if (movedIds.length) {
      // Renumber like a delete: the backend closes the source gap, so the ID
      // column must not keep stale values.
      setNotes((current) => dropNotesAndRenumber(current, movedIds));
      setSlideshowNotes((current) =>
        dropNotesAndRenumber(current, movedIds),
      );
    }

    clearSelection();

    if (message) {
      toastRef.current?.show(message);
    }
  }

  function autoScrollTableShell(event: ReactDragEvent<HTMLElement>) {
    const shell = tableShellRef.current;
    const scroller = tableScrollRef.current;

    if (!shell || !scroller || dragStateRef.current.draggedNoteId === null) {
      return;
    }

    // The rail at the card's top is chrome, not rows: scroll from the
    // scrollport's own edge so a drag across the filters leaves the table
    // still. The bottom edge stays on the shell because the bulk bar floats
    // over the scrollport there.
    const top = scroller.getBoundingClientRect().top;
    const bottom = shell.getBoundingClientRect().bottom;
    const threshold = 56;
    const maxStep = 24;

    if (event.clientY >= top && event.clientY < top + threshold) {
      const ratio = (top + threshold - event.clientY) / threshold;
      scroller.scrollTop -= Math.ceil(maxStep * Math.min(1, ratio));
    } else if (event.clientY > bottom - threshold) {
      const ratio = (event.clientY - (bottom - threshold)) / threshold;
      scroller.scrollTop += Math.ceil(maxStep * Math.min(1, ratio));
    }
  }

  async function handleBulkDelete(reportWorkStarted?: () => void) {
    if (!selectedIds.length) {
      return;
    }

    setActionError("");

    try {
      // Name the rows being destroyed, in the order they appear on screen.
      // "Delete 3 selected notes?" asks the collector to trust a count; the
      // first identities prove the selection is the one they meant.
      const selectedNotes = orderedNotes.filter((note) =>
        selectedIdSet.has(note.id),
      );
      const listedNotes = selectedNotes.slice(0, 3);
      const remainingCount = selectedNotes.length - listedNotes.length;
      const confirmed = await requestConfirmation({
        title: `Delete ${selectedIds.length} selected note${selectedIds.length === 1 ? "" : "s"}?`,
        body: "This cannot be undone.",
        confirmLabel: "Delete",
        children: listedNotes.length ? (
          <div className="confirm-note-list">
            <ul>
              {listedNotes.map((note) => (
                <li key={note.id}>
                  <span className="confirm-note-name">
                    {noteDisplayName(note)}
                  </span>
                  <span className="confirm-note-sub">
                    {noteIdentityDetails(note)}
                  </span>
                </li>
              ))}
            </ul>
            {remainingCount > 0 ? (
              <p className="confirm-note-more">
                and {remainingCount} more
              </p>
            ) : null}
          </div>
        ) : null,
      });

      if (!confirmed) {
        return;
      }

      // From here the rows are going away, so the bar may say it is working.
      reportWorkStarted?.();

      // Land the cursor where the selection started: the row that takes
      // the topmost deleted slot, or the new last row when the selection
      // ran to the end.
      const removal = deleteFocusAfterRemoval(orderedNotes, selectedIds);

      await Promise.all(selectedIds.map((id) => deleteNote(id, collectionId)));
      // Request the landing focus before the refetch sets the list, so the
      // request can never be flushed after the render it belongs to.
      landFocusAfterDelete(removal);
      await loadNotes();
      clearSelection();
    } catch (actionError) {
      // A failed bulk action must not leave a focus request behind for the
      // next list change to pick up.
      deferredRowFocusNoteIdRef.current = null;
      setActionError((actionError as ApiError).message);
    }
  }

  async function handleDeleteNote(
    noteId: number,
    { fromSlideshow = false }: { fromSlideshow?: boolean } = {},
  ): Promise<boolean> {
    const note =
      notes.find((entry) => entry.id === noteId) ??
      slideshowNotes.find((entry) => entry.id === noteId) ??
      null;
    // The row model carries this for every note in the painted list, but a
    // delete opened from the slideshow can name a note a filter has hidden
    // from the table, so the confirmation asks the shared derivation.
    const thumbnail = note ? noteThumbnailPath(note) : null;
    const details = note ? noteIdentityDetails(note) : "";
    const confirmed = await requestConfirmation({
      title: `Delete ${note ? noteDisplayName(note) : `note ${noteId}`}?`,
      body: "This cannot be undone.",
      confirmLabel: "Delete",
      // The title names the note; this shows it, so a collector confirms the
      // object rather than a word three other rows also answer to.
      children: note ? (
        <div className="confirm-note">
          {thumbnail ? (
            <img
              alt=""
              className="confirm-note-thumb"
              // The note's picture is a convenience in a confirmation; a
              // missing file should leave the identity text alone rather than
              // a broken-image glyph.
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
              src={thumbnail}
            />
          ) : null}
          <span className="confirm-note-meta">
            {details || "No grade, serial or date recorded."}
          </span>
        </div>
      ) : null,
    });

    if (!confirmed) {
      return false;
    }

    setActionError("");

    // Work out where the screen lands before the note leaves the list: for the
    // Table, the row that slips into the deleted note's slot (or the new last
    // row when the deleted note was last); for the slideshow, the note that
    // takes its place.
    const removal = fromSlideshow
      ? null
      : deleteFocusAfterRemoval(orderedNotes, [noteId]);
    const slideshowLanding = fromSlideshow
      ? slideshowLandingNoteId(slideshowNotes, noteId)
      : undefined;

    try {
      await deleteNote(noteId, collectionId);

      if (fromSlideshow) {
        // The route-sync effect is the single place that reacts to a route
        // whose note has left the list, so record the landing intent and let
        // it move the slideshow on rather than race it with a second route
        // write here.
        pendingSlideshowLandingRef.current = {
          removedId: noteId,
          landingId: slideshowLanding ?? null,
        };
      }

      setNotes((current) => dropNoteAndRenumber(current, noteId));
      setSelectedIds((current) => current.filter((id) => id !== noteId));
      setSlideshowNotes((current) => dropNoteAndRenumber(current, noteId));

      if (!fromSlideshow && removal) {
        landFocusAfterDelete(removal);
      }

      return true;
    } catch (deleteError) {
      setActionError((deleteError as ApiError).message);
      return false;
    }
  }

  // The editor's Delete removes the note it is showing. The landing is owned by
  // handleDeleteNote: it records the intended slide and lets the route-sync
  // effect move there, so the delete never races the effect with a second
  // route write.
  async function handleDeleteEditingNote() {
    if (editingNoteId == null) {
      return;
    }

    // Clear the dirty flag for the hand-off so closing the editor cannot trip
    // the discard guard; restore it if the delete is cancelled or fails.
    const wasDirty = editorDirtyRef.current;
    editorDirtyRef.current = false;

    const deleted = await handleDeleteNote(editingNoteId, {
      fromSlideshow: slideshowRouteActive,
    });

    if (!deleted) {
      editorDirtyRef.current = wasDirty;
    }
  }

  // The editor's Add before opens create mode positioned ahead of the note
  // being edited, in whichever screen the editor was opened over. Opening the
  // form discards unsaved changes, so it goes through the same guard as the
  // other exits.
  function handleAddBeforeEditingNote() {
    if (editingNoteId == null) {
      return;
    }

    guardEditorExit(() => {
      if (slideshowRouteActive) {
        openCreateNoteOverSlideshow(editingNoteId);
        return;
      }

      openCreateNoteBefore(editingNoteId);
    });
  }

  async function handleCopyNoteDetails(note: Note) {
    try {
      await copyTextToClipboard(formatNoteAsTsvRow(note));
      setActionError("");
    } catch {
      setActionError("Could not copy note details to clipboard.");
    }
  }

  function changeSlideshowIndex(
    updater: number | ((currentIndex: number) => number),
  ) {
    if (!slideshowNotes.length || !slideshowRouteActive) {
      return;
    }

    const currentIndexValue = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );
    const resolvedIndex =
      typeof updater === "function" ? updater(currentIndexValue) : updater;
    const boundedIndex =
      ((resolvedIndex % slideshowNotes.length) + slideshowNotes.length) %
      slideshowNotes.length;
    const nextNote = slideshowNotes[boundedIndex];

    if (!nextNote) {
      return;
    }

    navigateToTableRoute(slideshowRoute(nextNote.id));
  }

  function openPreview(noteId: number, previewKind: string) {
    if (!validPreviewKinds.has(previewKind)) {
      return;
    }

    navigateToTableRoute(slideshowRoute(noteId, { previewKind }));
  }

  function closePreview(noteId: number) {
    navigateToTableRoute(slideshowRoute(noteId), { replace: true });
  }

  function movePreview(offset: number) {
    if (
      !slideshowRouteActive ||
      !slideshowNotes.length ||
      !currentRoute.previewKind
    ) {
      return;
    }

    const direction = offset >= 0 ? 1 : -1;
    let nextNoteIndex = slideshowNotes.findIndex(
      (note) => note.id === currentRoute.noteId,
    );

    if (nextNoteIndex < 0) {
      return;
    }

    let nextItems = ["front", "back"].filter((kind) =>
      validPreviewKinds.has(kind),
    );
    let nextItemIndex = nextItems.findIndex(
      (kind) => kind === currentRoute.previewKind,
    );

    if (nextItemIndex < 0) {
      nextItemIndex = direction > 0 ? -1 : nextItems.length;
    }

    let remainingSteps = Math.abs(offset);

    while (remainingSteps > 0) {
      const candidateIndex = nextItemIndex + direction;

      if (candidateIndex >= 0 && candidateIndex < nextItems.length) {
        nextItemIndex = candidateIndex;
        remainingSteps -= 1;
        continue;
      }

      nextNoteIndex =
        (nextNoteIndex + direction + slideshowNotes.length) %
        slideshowNotes.length;
      nextItems = ["front", "back"];
      nextItemIndex = direction > 0 ? 0 : nextItems.length - 1;
      remainingSteps -= 1;
    }

    navigateToTableRoute(
      slideshowRoute(slideshowNotes[nextNoteIndex].id, {
        previewKind: nextItems[nextItemIndex],
      }),
    );
  }

  // The absolute sibling of movePreview: jump straight to the Nth page of the
  // preview sequence (front/back across every note), so the popover's counter
  // can be typed into. `position` is 1-based, matching how the counter reads.
  function jumpToPreview(position: number) {
    if (
      !slideshowRouteActive ||
      !slideshowNotes.length ||
      !currentRoute.previewKind
    ) {
      return;
    }

    const previewKinds = ["front", "back"].filter((kind) =>
      validPreviewKinds.has(kind),
    );
    const perNote = previewKinds.length;

    if (!perNote) {
      return;
    }

    const target = Math.min(
      Math.max(position, 1),
      slideshowNotes.length * perNote,
    );
    const nextNoteIndex = Math.floor((target - 1) / perNote);
    const nextItemIndex = (target - 1) % perNote;
    const nextNote = slideshowNotes[nextNoteIndex];

    if (!nextNote) {
      return;
    }

    navigateToTableRoute(
      slideshowRoute(nextNote.id, {
        previewKind: previewKinds[nextItemIndex],
      }),
    );
  }

  // The absolute sibling of movePreview: jump straight to the first or last
  // page of the same positional sequence, without counting steps. Returns
  // whether the preview moved, so its key handler only suppresses the key's
  // native behaviour when there was somewhere to go.
  function jumpPreview(edge: "start" | "end"): boolean {
    if (
      !slideshowRouteActive ||
      !slideshowNotes.length ||
      !currentRoute.previewKind
    ) {
      return false;
    }

    const atStart = edge === "start";
    const nextNoteIndex = atStart ? 0 : slideshowNotes.length - 1;
    const nextKind = atStart ? "front" : "back";
    const nextNote = slideshowNotes[nextNoteIndex];

    if (
      !nextNote ||
      (nextNote.id === currentRoute.noteId &&
        nextKind === currentRoute.previewKind)
    ) {
      return false;
    }

    navigateToTableRoute(
      slideshowRoute(nextNote.id, { previewKind: nextKind }),
    );

    return true;
  }

  function handleRowFocus(note: Note) {
    focusedRowIdRef.current = note.id;
    lastRowFocusNoteIdRef.current = note.id;

    if (mouseFocusSuppressRef.current) {
      mouseFocusSuppressRef.current = false;
    } else {
      setActiveNoteId(note.id);
    }
  }

  function handleRowBlur(note: Note, event: ReactFocusEvent<HTMLElement>) {
    // The selection bar belongs to the row's tab cycle, so moving focus into
    // it keeps the cursor (and the bar's exit target) alive.
    const toBulkBar =
      event.relatedTarget instanceof Element &&
      event.relatedTarget.closest(".table-bulk-bar");
    // Opening the sidebar with "b" keeps the row cursor lit, so the page still
    // shows where the keyboard was while the rail is open.
    const toSidebar =
      event.relatedTarget instanceof Element &&
      Boolean(event.relatedTarget.closest("#app-sidebar"));

    if (
      !toBulkBar &&
      !toSidebar &&
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      focusedRowIdRef.current =
        focusedRowIdRef.current === note.id ? null : focusedRowIdRef.current;
      setActiveNoteId((current) =>
        current === note.id ? null : current,
      );
    }
  }

  function handleRowClick(note: Note, event: ReactMouseEvent<HTMLElement>) {
    // Controls inside the row (the checkbox, drag handle, links and the
    // actions button) handle their own activation. A click that reaches the
    // row itself, or one of its plain cells, opens the note.
    if (
      event.target instanceof Element &&
      event.target.closest("a, button, input, select, textarea")
    ) {
      return;
    }

    openSlideshow(note.id);
  }

  function handleRowKeyDown(
    note: Note,
    event: ReactKeyboardEvent<HTMLElement>,
  ) {
    // Space toggles the row's selection, like the checkbox it shares a row
    // with. On the denomination link it would otherwise scroll the table, and
    // on the actions button it would open the menu. The checkbox already
    // toggles itself, and other controls such as tag chips keep their own
    // Space activation.
    if (event.key === " ") {
      if (
        event.target instanceof HTMLInputElement &&
        event.target.type === "checkbox"
      ) {
        return;
      }

      const isRow = event.target === event.currentTarget;
      const isSourceLink = event.target instanceof HTMLAnchorElement;
      const isActionsButton =
        event.target instanceof Element &&
        event.target.closest('[aria-haspopup="menu"]');

      if (!isRow && !isSourceLink && !isActionsButton) {
        return;
      }

      event.preventDefault();
      toggleNote(note.id);
      return;
    }

    // Enter on a control inside the row (the denomination link, the actions
    // button) activates that control. Only the row itself opens the
    // slideshow here; a row checkbox is handled by the table's window
    // handler.
    if (event.target !== event.currentTarget) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      openSlideshow(note.id);
    }
  }

  // Rows render from the deferred list while the empty row keys off the urgent
  // one, so for the frame after a filter empties the view both can be on
  // screen. Stretch the table only once both are empty, or that frame would
  // stretch stale rows to the scrollport's height.
  const emptyViewSettled = !orderedNotes.length && !deferredOrderedNotes.length;

  // The empty view is the one body row the screen still owns: it is not a note
  // and it only exists while the list is empty.
  const emptyTableContent = !orderedNotes.length ? (
    noCollections ? (
      <NoCollectionsPrompt />
    ) : notes.length ? (
      // A filter that matches nothing is the most travelled error path in
      // the screen: say the view is empty, not the collection, and put a
      // recovery next to it.
      <div className="table-empty-state">
        <p className="table-empty-title">No notes match the active filters.</p>
        <div className="table-empty-actions">
          {hasActiveFilters ? (
            <button className="button" onClick={clearAllFilters} type="button">
              Clear filters
            </button>
          ) : null}
        </div>
        <p className="table-empty-hint">
          A chip filters one field. Same field values are ORed; different fields
          are ANDed.
        </p>
      </div>
    ) : (
      // An empty collection is a first-run moment, not a failed query: it
      // names itself, offers both ways a note can arrive, and says where the
      // new note will land. The filtered-empty state above explains the filter
      // model instead, so the two never read alike.
      <div className="table-empty-state">
        <p className="table-empty-title">No notes in this collection yet.</p>
        {!isCollectionEditing && !showingNewCollectionForm ? (
          <div className="table-empty-actions">
            <button
              className="button button-primary"
              onClick={openCreateNote}
              type="button"
            >
              Add the first note
            </button>
            <Link className="button" to={CATALOG_ROUTES.importExport}>
              Import / Export
            </Link>
          </div>
        ) : null}
        <p className="table-empty-hint">
          A new note lands at the end of the collection’s order.
        </p>
      </div>
    )
  ) : null;

  rowHandlerImplRef.current = {
    onActionsRef(noteId, instance) {
      if (instance) {
        rowActionsMenuMapRef.current.set(noteId, instance);
      } else {
        rowActionsMenuMapRef.current.delete(noteId);
      }
    },
    onApplyTagFilter: applyTagFilter,
    onCopyNote(note) {
      void handleCopyNoteDetails(note);
    },
    onDeleteNote(noteId) {
      void handleDeleteNote(noteId);
    },
    onEditNote: openEditor,
    onInsertNoteAfter: openCreateNoteAfter,
    onMoveNote: openMoveForNote,
    onOpenNote: openSlideshow,
    onReorderNote: handleRowReorder,
    onRowBlur: handleRowBlur,
    onRowClick: handleRowClick,
    onRowElement: cursor.registerRowElement,
    onRowFocus: handleRowFocus,
    onRowKeyDown: handleRowKeyDown,
    onRowMouseDown() {
      mouseFocusSuppressRef.current = true;
    },
    onRowMouseUp() {
      mouseFocusSuppressRef.current = false;
    },
    onThumbElement(noteId, element) {
      if (element) {
        thumbPreviewElementMapRef.current.set(noteId, element);
      } else {
        thumbPreviewElementMapRef.current.delete(noteId);
      }
    },
    onThumbEnter: showThumbPreview,
    onThumbLeave: hideThumbPreview,
    onToggleSelection: toggleNote,
  };

  // The collection's name (or its rename form) sits above the card, as the
  // screen's heading; the card's rail carries only the view's controls.
  const collectionHeading = isCollectionEditing ? (
    <form
      className="collection-rename-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSaveCollectionEdit?.();
      }}
    >
      <input
        aria-label="Collection name"
        className="showcase-name-field"
        disabled={savingCollectionEdit}
        onBlur={onCollectionEditNameBlur ?? undefined}
        onChange={(event) =>
          onCollectionEditNameChange?.(event.target.value)
        }
        onKeyDown={onCollectionEditNameKeyDown ?? undefined}
        ref={collectionEditFieldRef}
        value={collectionEditName}
      />
      <CollectionCommitPair
        cancelDisabled={savingCollectionEdit}
        onCancel={onCancelCollectionEdit ?? (() => {})}
        saveDisabled={
          !canSaveCollectionEdit || savingCollectionEdit || loadingCollections
        }
        saving={savingCollectionEdit}
      />
    </form>
  ) : showingNewCollectionForm ? (
    <form
      className="collection-rename-form"
      onSubmit={handleNewCollectionSubmit}
    >
      <input
        aria-label="Collection name"
        className="showcase-name-field"
        disabled={savingNewCollection}
        onChange={(event) => {
          onNewCollectionNameChange?.(event.target.value);
        }}
        onKeyDown={handleNewCollectionNameKeyDown}
        ref={collectionNameFieldRef}
        value={newCollectionName}
      />
      <CollectionCommitPair
        cancelDisabled={savingNewCollection}
        onCancel={onCancelNewCollection ?? (() => {})}
        saveDisabled={savingNewCollection}
        saving={savingNewCollection}
      />
    </form>
  ) : renamingCollection ? (
    <form className="collection-rename-form" onSubmit={submitCollectionRename}>
      <input
        aria-describedby={
          collectionActionError ? collectionRenameErrorId : undefined
        }
        aria-invalid={collectionActionError ? true : undefined}
        aria-label="Collection name"
        className="showcase-name-field"
        disabled={savingCollectionRename}
        onChange={(event) => {
          setCollectionRenameDraft(event.target.value);
          setCollectionActionError("");
        }}
        onKeyDown={handleCollectionRenameKeyDown}
        ref={collectionRenameFieldRef}
        value={collectionRenameDraft}
      />
      <CollectionCommitPair
        cancelDisabled={savingCollectionRename}
        onCancel={cancelCollectionRename}
        saveDisabled={savingCollectionRename}
        saving={savingCollectionRename}
      />
    </form>
  ) : (
    <div className="collection-title-row">
      {collection && onRenameCollection && !isNewCollection ? (
        // The heading keeps the plain collection name; the button inside it
        // owns the rename action and its fuller label.
        <h1 aria-label={collection.name}>
          <button
            aria-label={`Rename collection: ${collection.name}`}
            className="collection-title-button"
            onClick={startCollectionRename}
            ref={collectionTitleButtonRef}
            title="Rename collection (e)"
            type="button"
          >
            {collection.name}
          </button>
        </h1>
      ) : (
        <h1>{collection?.name ?? "Notes"}</h1>
      )}
      {collection &&
      !isNewCollection &&
      (onRenameCollection || onDeleteCollection) ? (
        <ActionsMenu items={collectionActionItems} label="Collection actions" />
      ) : null}
    </div>
  );

  const collectionHeadingActions = isCollectionEditing ? (
    <div className="inline-actions">
      <button
        className="button button-danger"
        disabled={deletingCollectionEdit}
        onClick={onDeleteCollectionEdit ?? undefined}
        type="button"
      >
        Delete collection
      </button>
    </div>
  ) : null;

  // The error a collection form owns, computed once: only one of the three
  // drafts can be open, and the line under the heading is absent when there is
  // nothing to say.
  const headingErrorText = showingNewCollectionForm
    ? newCollectionError
    : isCollectionEditing
      ? collectionEditError
      : collectionActionError;
  const headingNotice =
    (isCollectionEditing && collectionEditDialog) || headingErrorText ? (
      <>
        {isCollectionEditing && collectionEditDialog
          ? collectionEditDialog
          : null}
        {headingErrorText ? (
          <p
            className="error-text"
            id={renamingCollection ? collectionRenameErrorId : undefined}
            role="alert"
          >
            {headingErrorText}
          </p>
        ) : null}
      </>
    ) : null;

  // One card in every state: the rail and the collection's name stay mounted
  // while the rows load or fail, so a collection switch never swaps the head
  // out from under the reader (or under a pointer already on it).
  const loadingNotes = loading || loadingCollections;
  const tableBody = loadingNotes ? (
    <div className="table-loading-body" role="status">
      <p className="table-loading-title">Loading notes…</p>
      <p className="table-loading-detail">
        Reading the notes stored on this device.
      </p>
    </div>
  ) : loadError ? (
    <div className="table-load-error-body">
      <div className="table-load-error-copy" role="alert">
        <h2 className="table-load-error-title">
          Couldn’t load this collection’s notes.
        </h2>
        <p className="table-load-error-detail">{loadError}</p>
      </div>
      <p className="table-load-error-note">
        Your notes stay on this device and aren’t affected.
      </p>
      <button
        className="button button-primary"
        onClick={retryNotesLoad}
        type="button"
      >
        Try again
      </button>
    </div>
  ) : null;
  const tableBodyClassName = loadingNotes
    ? "table-loading"
    : loadError
      ? "table-load-error"
      : "";

  // The footer's two voices: the full sentence the eye reads and the live
  // region announces, plus the reorder report beside it.
  const shownCount = deferredOrderedNotes.length;
  const noteNoun = notes.length === 1 ? "note" : "notes";
  const sortLabel = (sortKey ? getTableColumn(sortKey)?.label : null) ?? "#";
  const sortWord = sortDirection === "asc" ? "ascending" : "descending";

  return (
    <section className="screen-stack" ref={tableScreenRef}>
      {confirmDialog}

      {thumbPreviewState?.top != null && thumbPreviewState.left != null
        ? createPortal(
            <span
              className="table-thumb-preview table-thumb-preview--floating is-visible"
              style={{
                left: thumbPreviewState.left,
                top: thumbPreviewState.top,
              }}
            >
              <img
                alt=""
                onError={() => setThumbPreviewState(null)}
                src={
                  rowModelsByNoteId.get(thumbPreviewState.noteId)?.frontThumb ??
                  undefined
                }
              />
            </span>,
            document.body,
          )
        : null}

      {slideshowOpen ? (
        <Slideshow
          collectionName={collection?.name}
          currentIndex={slideshowIndex}
          filterConditions={slideshowFilterConditions}
          keyboardDisabled={editorOverlayOpen}
          notes={slideshowNotes}
          onAdd={openCreateNoteOverSlideshow}
          onChangeIndex={changeSlideshowIndex}
          onClose={closeSlideshow}
          onCopy={setActionError}
          onEdit={openEditor}
          onJump={(position) => changeSlideshowIndex(position - 1)}
          onOpenPreview={openPreview}
          onClosePreview={closePreview}
          onMovePreview={movePreview}
          onJumpPreview={jumpToPreview}
          onPreviewEnd={() => jumpPreview("end")}
          onPreviewStart={() => jumpPreview("start")}
          previewKind={currentRoute.previewKind}
        />
      ) : null}

      {editorOverlayOpen ? (
        <section className="edit-note-overlay" ref={editorOverlayRef}>
          <div className="edit-note-overlay-frame">
            <NoteEditForm
              selectedCollectionId={collectionId}
              cancelLabel="Close"
              currentNotePosition={currentEditingNotePosition}
              initialPositionMode={createPositionMode}
              initialPositionReferenceId={createPositionReferenceId}
              nextNoteId={nextEditingNoteId}
              noteId={editingNoteId}
              onAddBefore={handleAddBeforeEditingNote}
              onCancel={() => guardEditorExit(() => closeEditorRef.current?.())}
              onDelete={handleDeleteEditingNote}
              onDirtyChange={handleEditorDirtyChange}
              onImagePreviewChange={handleEditorImagePreviewChange}
              onJumpToPosition={jumpEditorToPosition}
              onNavigateNext={() =>
                guardEditorExit(() => navigateToAdjacentEdit(nextEditingNoteId))
              }
              onNavigatePrevious={() =>
                guardEditorExit(() =>
                  navigateToAdjacentEdit(previousEditingNoteId),
                )
              }
              onReady={resetEditorOverlayScroll}
              onSaveSuccess={handleSaveEditedNote}
              overlay
              previousNoteId={previousEditingNoteId}
              shortcutsDisabled={confirmOpen}
              totalNotesInView={totalNotesInEditorList}
            />
          </div>
        </section>
      ) : null}

      <div
        className="screen-body"
        inert={editorOverlayOpen || slideshowOpen}
      >
        {collectionsError ? (
          <p className="error-text" role="alert">
            {collectionsError}
          </p>
        ) : null}
        {actionError ? (
          <p className="error-text" role="alert">
            {actionError}
          </p>
        ) : null}
        {shellToastRef ? null : <ToastHost toastRef={localToastRef} />}

        {moveRequest && collectionId != null ? (
          <MoveNotesDialog
            collections={collections}
            currentCollectionId={collectionId}
            noteIds={moveRequest.noteIds}
            onClose={() => setMoveRequest(null)}
            onMoved={(destinationId, movedCount) => {
              // Both sides of the move: this table drops the rows and the
              // destination gains them, whether the move stays here or opens
              // the destination's table next.
              onNoteCountChange?.(
                collectionId,
                Math.max(0, notes.length - movedCount),
              );
              bumpCollectionNoteCount(destinationId, movedCount);
            }}
            onStayed={handleMoveStayed}
          />
        ) : null}

        {ownershipOpen && selectedNotes.length ? (
          <BulkOwnershipPanel
            anchorRef={bulkBarRef}
            error={ownershipError}
            notes={selectedNotes}
            onApply={applyOwnership}
            onClose={closeOwnershipPanel}
            saving={ownershipSaving}
          />
        ) : null}

        {tagsOpen && selectedNotes.length ? (
          <BulkTagPanel
            anchorRef={bulkBarRef}
            error={tagsError}
            notes={selectedNotes}
            onApply={applyTags}
            onClearAll={handleClearAllTags}
            onClose={closeTagsPanel}
            saving={tagsSaving}
            vocabulary={tagVocabulary}
            vocabularyError={tagVocabularyError}
            vocabularyLoading={tagVocabularyLoading}
          />
        ) : null}

        <div className="panel-heading panel-heading--compact">
          <div className="panel-heading-copy">
            {collectionHeading}
            {headingNotice}
          </div>
          {collectionHeadingActions}
        </div>

        <NotesTableView
          body={tableBody}
          cardClassName={tableBodyClassName}
          bulkBar={
            selectedIds.length ? (
              <TableBulkBar
                barRef={bulkBarRef}
                canMove={canMoveNotes}
                canMoveSelectionDown={selectionReorderRun?.canMoveDown ?? false}
                canMoveSelectionUp={selectionReorderRun?.canMoveUp ?? false}
                canReorder={reorderRail}
                onClear={clearSelection}
                onDelete={handleBulkDelete}
                onMove={openMoveForSelection}
                onMoveSelectionDown={() => handleSelectionReorder(1)}
                onMoveSelectionUp={() => handleSelectionReorder(-1)}
                onOwnership={toggleOwnershipPanel}
                onTags={toggleTagsPanel}
                onLeaveBackward={() => {
                  selectionTabArmedRef.current = false;
                  focusRowActionsButtonByNoteId(bulkBarExitNoteId());
                }}
                onLeaveForward={() => {
                  selectionTabArmedRef.current = false;
                  focusRowCheckboxByNoteId(bulkBarExitNoteId());
                }}
                selectedCount={selectedIds.length}
                selectionContiguous={selectionReorderRun != null}
                saving={reorderLoading}
                ownershipButtonRef={bulkOwnershipButtonRef}
                ownershipOpen={ownershipOpen}
                ownershipSaving={ownershipSaving}
                tagsButtonRef={bulkTagsButtonRef}
                tagsOpen={tagsOpen}
                tagsSaving={tagsSaving}
                />
              ) : null
          }
          canResetView={canResetView}
          columns={visibleColumns}
          emptyContent={emptyTableContent}
          emptyView={emptyViewSettled}
          filterBar={{
            conditions,
            hasRows: deferredOrderedNotes.length > 0,
            onConditionsChange: handleConditionsChange,
            searchColumns,
            tagNames,
          }}
          filterBarRef={filterBarRef}
          focusAnchorRef={tableFocusAnchorRef}
          footerAnnouncer={
            <p
              aria-atomic="true"
              aria-live="polite"
              className="table-announcer"
            >
              {reorderAnnouncement}
            </p>
          }
          footerHint={
            reorderHint ? (
              <span className="table-footer-segment">{reorderHint}</span>
            ) : null
          }
          footerSummary={
            <>
              Showing {shownCount} of {notes.length} {noteNoun} · sorted by{" "}
              {sortLabel} {sortWord}
              {find.status}
              {selectedIds.length
                ? ` · ${selectedIds.length} selected`
                : ""}
            </>
          }
          footerStatus={
            reorderLoading ? (
              <span className="table-footer-status">
                Saving manual order...
              </span>
            ) : reorderUndoAvailable && reorderUndo ? (
              <span className="table-footer-status">
                Moved to position {reorderUndo.position}
                <span aria-hidden="true"> · </span>
                <button
                  className="table-footer-undo"
                  onClick={handleUndoReorder}
                  title="Restore the order from before the last move"
                  type="button"
                >
                  Undo
                </button>
              </span>
            ) : null
          }
          handlers={rowHandlers}
          hideableColumns={hideableColumns}
          lastVisibleDataColumnKey={lastVisibleDataColumnKey}
          onCloseShortcuts={() => setShowShortcutsHelp(false)}
          onDragOver={autoScrollTableShell}
          onResetView={resetTableState}
          onToggleColumn={toggleColumnVisibility}
          railStart={
            !isCollectionEditing && !showingNewCollectionForm ? (
              <AddNoteButton
                disabled={noCollections || isNewCollection}
                onClick={openCreateNote}
              />
            ) : null
          }
          rows={deferredOrderedNotes}
          shellRef={tableShellRef}
          showShortcutsHelp={showShortcutsHelp}
          surface={{
            allVisibleSelected,
            ariaBusy: rowsPending,
            canMove: canMoveNotes,
            canReorder,
            dragStateRef,
            loading,
            onReorder: handleReorder,
            reorderRail,
            selectAllRef,
            selectedIdSet,
            sortDirection,
            sortKey,
            toggleAllVisible,
            toggleSort,
          }}
          table={table}
          visibleColumnKeys={visibleColumnKeys}
          />
      </div>
    </section>
  );
}

export { NotesTable };
