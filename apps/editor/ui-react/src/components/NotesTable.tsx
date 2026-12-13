import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { isEmptyLibrary } from "../lib/libraryState";
import { selectedRunFor } from "../lib/noteRuns";
import { applyNoteView } from "../lib/noteView";
import {
  conditionsFromRoute,
  emptyTableRoute,
  hasSlideshowContext,
  parseTableHash,
} from "../lib/tableRoute";
import type { TableRoute } from "../lib/tableRoute";
import {
  dataColumns,
  defaultSortKey,
  getTableColumn,
  hideableColumns,
  hideableDataColumns,
  tableColumns,
} from "../lib/tableColumns";
import { collectTagNames } from "../lib/tagNames";
import { useBulkNoteEditing } from "../lib/useBulkNoteEditing";
import { useCollectionRename } from "../lib/useCollectionRename";
import { useNoteEditorController } from "../lib/useNoteEditorController";
import { useNotesTable } from "../lib/useNotesTable";
import { useTableCommands } from "../lib/useTableCommands";
import { useTableFocusGlue } from "../lib/useTableFocusGlue";
import { useTableNoteDeletion } from "../lib/useTableNoteDeletion";
import { useTableNotes } from "../lib/useTableNotes";
import { useTableReorder } from "../lib/useTableReorder";
import { useTableRowHandlers } from "../lib/useTableRowHandlers";
import { useTableSelection } from "../lib/useTableSelection";
import { useTableShortcuts } from "../lib/useTableShortcuts";
import { useTableSlideshow } from "../lib/useTableSlideshow";
import { useTableViewState } from "../lib/useTableViewState";
import { useThumbPreview } from "../lib/useThumbPreview";
import { AddNoteButton } from "./AddNoteButton";
import { useConfirmation } from "./ConfirmDialog";
import { NotesTableBody } from "./NotesTableBody";
import { NotesTableLayers } from "./NotesTableLayers";
import { NotesTableView } from "./NotesTableView";
import type { DragState, NotesTableController } from "./NotesTableView";
import { useToastHost } from "./Toast";
import type { ToastHandle } from "./Toast";
import type { Collection, FilterCondition, Note } from "../types/domain";

interface MoveRequest {
  noteIds: number[];
}

interface DeleteFocus {
  rowNoteId: number | null;
  emptiesView: boolean;
}

export type { NotesTableProps } from "./NotesTable.types";
import type { NotesTableProps } from "./NotesTable.types";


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
  // Drag feedback lives in the rows (see TableRows.jsx), which are its only
  // writer; this ref mirrors it synchronously so the shell's edge auto-scroll
  // can ask whether a note is in the air without a table render.
  const dragStateRef = useRef<DragState>({
    draggedNoteId: null,
    dropTarget: null,
  });
  const tableScreenRef = useRef<HTMLElement | null>(null);
  const tableShellRef = useRef<HTMLDivElement | null>(null);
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
  // A mouse press focuses the row before any drag or click resolves. The
  // flag marks that focus as mouse-driven so it claims focus memory but
  // not the cursor paint: selection happens on drop, keyboard moves, and
  // slideshow return — never on mouse down.
  const mouseFocusSuppressRef = useRef<boolean>(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Filter chips: view state only. A cold-opened slideshow URL carries the
  // chips so closing the slideshow returns to the same filtered table.
  const [conditions, setConditions] = useState<FilterCondition[]>(() =>
    conditionsFromRoute(initialRouteRef.current),
  );
  const hadConditionsRef = useRef(conditions.length > 0);
// Table structure — sort and visible columns — is one saved, per-collection
  // preference. Filters, search and selection are not: they are seeded from a
  // slideshow URL when it carries context and otherwise start empty.
  const {
    resetSort,
    sortDirection,
    sortKey,
    toggleColumnVisibility,
    toggleSort,
    visibleColumnKeys,
  } = useTableViewState({
    collectionId,
    collections,
    collectionsError,
    initialRoute: initialRouteRef.current,
    loadingCollections,
    setConditions,
  });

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

  const {
    bumpCollectionNoteCount,
    loadError,
    loadNotes,
    loading,
    notes,
    notesCollectionIdRef,
    notesRef,
    retryNotesLoad,
    setNotes,
  } = useTableNotes({
    collectionId,
    collections,
    loadingCollections,
    onNoteCountChange,
  });

  // The filter bar owns its draft and field; this ref is only the table's way
  // to focus it (the `/` shortcut) or reset it (Reset view, collection switch).
  const filterBarRef = useRef<{
    focus: () => void;
    reset: () => void;
  } | null>(null);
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

    resetSort();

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
  const [showShortcutsHelp, setShowShortcutsHelp] = useState<boolean>(false);
  const [columnFilterHeights, setColumnFilterHeights] = useState<
    Record<string, number>
  >({});
  // The scrollbar owns its metrics; the table only needs to know whether its
  // gutter column is showing, which changes the column widths.
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const confirmOpenRef = useRef<boolean>(false);
  const {
    confirm: requestConfirmation,
    dialog: confirmDialog,
    isOpen: confirmOpen,
  } = useConfirmation();
  confirmOpenRef.current = confirmOpen;

  const {
    cancelCollectionRename,
    collectionActionError,
    collectionNameFieldRef,
    collectionRenameDraft,
    collectionRenameErrorId,
    collectionRenameFieldRef,
    collectionTitleButtonRef,
    handleCollectionRenameKeyDown,
    handleDeleteCollectionAction,
    handleNewCollectionNameKeyDown,
    handleNewCollectionSubmit,
    renamingCollection,
    savingCollectionRename,
    setCollectionActionError,
    setCollectionRenameDraft,
    showingNewCollectionForm,
    startCollectionRename,
    submitCollectionRename,
  } = useCollectionRename({
    collection,
    collectionId,
    confirm: (options) => requestConfirmation(options),
    isNewCollection,
    onCancelNewCollection,
    onDeleteCollection,
    onRenameCollection,
    onSaveNewCollection,
  });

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
  function focusTableAnchor() {
    // With no rows left there is no row to land on. Keeping focus on the
    // anchor rather than letting it fall to <body> preserves the table's
    // Escape and Tab behaviour.
    tableFocusAnchorRef.current?.focus({ preventScroll: true });
  }

  function clearFiltersAndResetDraft() {
    setConditions([]);
    filterBarRef.current?.reset();
  }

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
  const {
    hideThumbPreview,
    setThumbPreviewState,
    showThumbPreview,
    thumbPreviewElementMapRef,
    thumbPreviewState,
  } = useThumbPreview({ tableScrollRef });
  const clearRowCursor = useCallback(() => {
    // The keyboard cursor is focus memory plus paint: both must drop
    // together so the highlight can never outlive its focus target or
    // vice versa. The last-focused-row memory is deliberately left alone —
    // it is what lets the editor overlay hand the cursor back on close.
    focusedRowIdRef.current = null;
    setActiveNoteId(null);
  }, [focusedRowIdRef, setActiveNoteId]);

  const {
    changeSlideshowIndex,
    closePreview,
    closeSlideshow,
    jumpPreview,
    jumpToPreview,
    movePreview,
    navigateToTableRoute,
    openPreview,
    openSlideshow,
    pendingSlideshowLandingRef,
    setSlideshowNotes,
    slideshowFilterConditions,
    slideshowIndex,
    slideshowNotes,
    slideshowOpen,
    slideshowRoute,
    slideshowRouteActive,
  } = useTableSlideshow({
    collectionId,
    conditions,
    currentRoute,
    focusRestoreNoteIdRef,
    loading,
    navigate,
    notes,
    orderedNotes,
    pathname: location.pathname,
    resetColumnScroll,
    setActiveNoteId,
    sortDirection,
    sortKey,
  });

  const {
    applyTagFilter,
    bulkBarExitNoteId,
    clearAllFilters,
    focusRowActionsButtonByNoteId,
    focusRowCheckboxByNoteId,
    handleConditionsChange,
    landFocusAfterDelete,
    moveRowFocus,
    pageTable,
    resetTableState,
  } = useTableCommands({
    activeNoteId,
    cursor,
    deferredAnchorFocusRef,
    deferredRowFocusNoteIdRef,
    filterBarRef,
    focusTableAnchor,
    moveCursorFocus,
    orderedNotes,
    pageCursor,
    resetColumnScroll,
    resetSort,
    selectedIdsRef,
    setConditions,
    setSelectedIds,
  });

  const {
    handleBulkDelete,
    handleCopyNoteDetails,
    handleDeleteNote,
  } = useTableNoteDeletion({
    collectionId,
    deferredRowFocusNoteIdRef,
    landFocusAfterDelete,
    loadNotes,
    notes,
    orderedNotes,
    pendingSlideshowLandingRef,
    requestConfirmation,
    selectedIdSet,
    selectedIds,
    setActionError,
    setNotes,
    setSelectedIds,
    setSlideshowNotes,
    slideshowNotes,
  });

  const {
    applyOwnership,
    applyTags,
    bulkOwnershipButtonRef,
    bulkTagsButtonRef,
    closeOwnershipPanel,
    closeTagsPanel,
    handleClearAllTags,
    handleMoveStayed,
    moveRequest,
    openMoveForNote,
    openMoveForSelection,
    openOwnershipPanel,
    openTagsPanel,
    ownershipError,
    ownershipOpen,
    ownershipSaving,
    setMoveRequest,
    tagVocabulary,
    tagVocabularyError,
    tagVocabularyLoading,
    tagsError,
    tagsOpen,
    tagsSaving,
    toggleOwnershipPanel,
    toggleTagsPanel,
  } = useBulkNoteEditing({
    canMoveNotes,
    clearSelection,
    collectionId,
    loadNotes,
    orderedNotes,
    requestConfirmation,
    selectedIds,
    selectedIdsRef,
    selectedNotes,
    setActionError,
    setNotes,
    setSlideshowNotes,
    showToast: (message) => toastRef.current?.show(message),
  });

  const {
    closeEditor,
    closeEditorRef,
    createPositionMode,
    createPositionReferenceId,
    creatingNote,
    currentEditingNotePosition,
    editingNoteId,
    editorList,
    editorOverlayOpen,
    editorImagePreviewOpenRef,
    guardEditorExit,
    handleAddBeforeEditingNote,
    handleDeleteEditingNote,
    handleEditorDirtyChange,
    handleEditorImagePreviewChange,
    handleSaveEditedNote,
    jumpEditorToPosition,
    navigateToAdjacentEdit,
    nextEditingNoteId,
    openCreateNote,
    openCreateNoteAfter,
    openCreateNoteBefore,
    openCreateNoteOverSlideshow,
    openEditor,
    previousEditingNoteId,
    resetEditorOverlayScroll,
    totalNotesInEditorList,
  } = useNoteEditorController({
    confirmOpenRef,
    currentRoute,
    currentRouteRef,
    deferredRowFocusNoteIdRef,
    editorCloseFocusRef,
    editorOverlayRef,
    handleDeleteNote,
    isNewCollection,
    lastRowFocusNoteIdRef,
    navigateToTableRoute,
    orderedNotes,
    requestConfirmation,
    setActionError,
    setNotes,
    setSelectedIds,
    setSlideshowNotes,
    showToast: (message) => toastRef.current?.show(message),
    slideshowNotes,
    slideshowRoute,
    slideshowRouteActive,
  });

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
  const { rowActionsMenuMapRef, rowHandlers } = useTableRowHandlers({
    applyTagFilter,
    focusedRowIdRef,
    handleCopyNoteDetails,
    handleDeleteNote,
    handleRowReorder,
    hideThumbPreview,
    lastRowFocusNoteIdRef,
    mouseFocusSuppressRef,
    openCreateNoteAfter,
    openEditor,
    openMoveForNote,
    openSlideshow,
    registerRowElement: cursor.registerRowElement,
    setActiveNoteId,
    showThumbPreview,
    thumbPreviewElementMapRef,
    toggleNote,
  });

  useTableFocusGlue({
    allVisibleSelected,
    clearRowCursor,
    collectionId,
    conditions,
    cursor,
    deferredAnchorFocusRef,
    deferredRowFocusNoteIdRef,
    editorCloseFocusRef,
    editorOverlayOpen,
    escapeResumeNoteIdRef,
    focusRestoreNoteIdRef,
    focusRowByNoteId,
    focusTableAnchor,
    lastRowFocusNoteIdRef,
    loading,
    notesCollectionIdRef,
    orderedNotes,
    pendingHighlightNoteIdsRef,
    pendingSlideshowLandingRef,
    resetColumnScroll,
    rowElementMapRef,
    rowVirtualizer,
    rowsPending,
    selectAllRef,
    selectionTabArmedRef,
    slideshowRouteActive,
    someVisibleSelected,
    sortDirection,
    sortKey,
    tableFocusAnchorRef,
    tableScrollRef,
  });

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

  // Rows render from the deferred list while the empty row keys off the urgent
  // one, so for the frame after a filter empties the view both can be on
  // screen. Stretch the table only once both are empty, or that frame would
  // stretch stale rows to the scrollport's height.
  const emptyViewSettled = !orderedNotes.length && !deferredOrderedNotes.length;
  const sortLabel = (sortKey ? getTableColumn(sortKey)?.label : null) ?? "#";
  const sortWord = sortDirection === "asc" ? "ascending" : "descending";

  return (
    <section className="screen-stack" ref={tableScreenRef}>
      <NotesTableLayers
        changeSlideshowIndex={changeSlideshowIndex}
        closePreview={closePreview}
        closeSlideshow={closeSlideshow}
        collection={collection}
        collectionId={collectionId}
        confirmDialog={confirmDialog}
        createPositionMode={createPositionMode}
        createPositionReferenceId={createPositionReferenceId}
        currentEditingNotePosition={currentEditingNotePosition}
        currentPreviewKind={currentRoute.previewKind}
        editorOverlayOpen={editorOverlayOpen}
        editorOverlayRef={editorOverlayRef}
        editingNoteId={editingNoteId}
        filterConditions={slideshowFilterConditions}
        frontThumb={
          thumbPreviewState
            ? rowModelsByNoteId.get(thumbPreviewState.noteId)?.frontThumb
            : null
        }
        handleAddBeforeEditingNote={handleAddBeforeEditingNote}
        handleDeleteEditingNote={handleDeleteEditingNote}
        handleEditorDirtyChange={handleEditorDirtyChange}
        handleEditorImagePreviewChange={handleEditorImagePreviewChange}
        handleSaveEditedNote={handleSaveEditedNote}
        jumpPreview={jumpPreview}
        jumpToPreview={jumpToPreview}
        movePreview={movePreview}
        nextEditingNoteId={nextEditingNoteId}
        notes={slideshowNotes}
        onAdd={openCreateNoteOverSlideshow}
        onCancelEditor={() => guardEditorExit(() => closeEditorRef.current?.())}
        onCopyError={setActionError}
        onEdit={openEditor}
        onEditorReady={resetEditorOverlayScroll}
        onJumpEditor={jumpEditorToPosition}
        onNavigateNext={() =>
          guardEditorExit(() => navigateToAdjacentEdit(nextEditingNoteId))
        }
        onNavigatePrevious={() =>
          guardEditorExit(() => navigateToAdjacentEdit(previousEditingNoteId))
        }
        onOpenPreview={openPreview}
        onThumbPreviewError={() => setThumbPreviewState(null)}
        previousEditingNoteId={previousEditingNoteId}
        shortcutsDisabled={confirmOpen}
        slideshowIndex={slideshowIndex}
        slideshowOpen={slideshowOpen}
        thumbPreview={thumbPreviewState}
        totalNotesInEditorList={totalNotesInEditorList}
      />

      <NotesTableBody
        actionError={actionError}
        bulk={{
          barRef: bulkBarRef,
          canMove: canMoveNotes,
          canMoveSelectionDown: selectionReorderRun?.canMoveDown ?? false,
          canMoveSelectionUp: selectionReorderRun?.canMoveUp ?? false,
          canReorder: reorderRail,
          onClear: clearSelection,
          onDelete: handleBulkDelete,
          onLeaveBackward: () => {
            selectionTabArmedRef.current = false;
            focusRowActionsButtonByNoteId(bulkBarExitNoteId());
          },
          onLeaveForward: () => {
            selectionTabArmedRef.current = false;
            focusRowCheckboxByNoteId(bulkBarExitNoteId());
          },
          onMove: openMoveForSelection,
          onMoveSelectionDown: () => handleSelectionReorder(1),
          onMoveSelectionUp: () => handleSelectionReorder(-1),
          onOwnership: toggleOwnershipPanel,
          onTags: toggleTagsPanel,
          ownershipOpen,
          ownershipSaving,
          reorderLoading,
          selectedCount: selectedIds.length,
          selectionContiguous: selectionReorderRun != null,
          tagsOpen,
          tagsSaving,
        }}
        collectionsError={collectionsError}
        container={{
          hasActiveFilters,
          isCollectionEditing,
          isNewCollection,
          loadError,
          loading,
          loadingCollections,
          noCollections,
          notesCount: notes.length,
          onClearFilters: clearAllFilters,
          onCreateNote: openCreateNote,
          onRetryLoad: retryNotesLoad,
          shownCount: deferredOrderedNotes.length,
          sortLabel,
          sortWord,
        }}
        handlers={rowHandlers}
        heading={{
          canSaveCollectionEdit,
          cancelCollectionRename,
          collection,
          collectionActionError,
          collectionEditDialog,
          collectionEditError,
          collectionEditFieldRef,
          collectionEditName,
          collectionNameFieldRef,
          collectionRenameDraft,
          collectionRenameErrorId,
          collectionRenameFieldRef,
          collectionTitleButtonRef,
          deletingCollectionEdit,
          handleCollectionRenameKeyDown,
          handleDeleteCollectionAction,
          handleNewCollectionNameKeyDown,
          handleNewCollectionSubmit,
          isCollectionEditing,
          isNewCollection,
          loadingCollections,
          newCollectionError,
          newCollectionName,
          onCancelCollectionEdit,
          onCancelNewCollection,
          onCollectionEditNameBlur,
          onCollectionEditNameChange,
          onCollectionEditNameKeyDown,
          onDeleteCollection,
          onDeleteCollectionEdit,
          onNewCollectionNameChange,
          onRenameCollection,
          onSaveCollectionEdit,
          renamingCollection,
          savingCollectionEdit,
          savingCollectionRename,
          savingNewCollection,
          setCollectionActionError,
          setCollectionRenameDraft,
          showingNewCollectionForm,
          startCollectionRename,
          submitCollectionRename,
        }}
        inert={editorOverlayOpen || slideshowOpen}
        localToastRef={localToastRef}
        move={
          moveRequest && collectionId != null
            ? {
                collections,
                currentCollectionId: collectionId,
                noteIds: moveRequest.noteIds,
                onClose: () => setMoveRequest(null),
                onMoved: (destinationId, movedCount) => {
                  // Both sides of the move: this table drops the rows and the
                  // destination gains them, whether the move stays here or
                  // opens the destination's table next.
                  onNoteCountChange?.(
                    collectionId,
                    Math.max(0, notes.length - movedCount),
                  );
                  bumpCollectionNoteCount(destinationId, movedCount);
                },
                onStayed: handleMoveStayed,
              }
            : null
        }
        panels={{
          bulkBarRef,
          onApplyOwnership: applyOwnership,
          onApplyTags: applyTags,
          onClearAllTags: handleClearAllTags,
          onCloseOwnership: closeOwnershipPanel,
          onCloseTags: closeTagsPanel,
          ownershipButtonRef: bulkOwnershipButtonRef,
          ownershipError,
          ownershipOpen,
          ownershipSaving,
          selectedNotes,
          tagsButtonRef: bulkTagsButtonRef,
          tagVocabulary,
          tagVocabularyError,
          tagVocabularyLoading,
          tagsError,
          tagsOpen,
          tagsSaving,
        }}
        showLocalToastHost={!shellToastRef}
        table={{
          allVisibleSelected,
          canMove: canMoveNotes,
          canReorder,
          canResetView,
          columns: visibleColumns,
          conditions,
          dragStateRef,
          emptyView: emptyViewSettled,
          filterBarRef,
          findStatus: find.status,
          focusAnchorRef: tableFocusAnchorRef,
          footerHint: reorderHint ? (
            <span className="table-footer-segment">{reorderHint}</span>
          ) : null,
          footerStatus: reorderLoading ? (
            <span className="table-footer-status">Saving manual order...</span>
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
          ) : null,
          hideableColumns,
          lastVisibleDataColumnKey,
          loading,
          onCloseShortcuts: () => setShowShortcutsHelp(false),
          onConditionsChange: handleConditionsChange,
          onDragOver: autoScrollTableShell,
          onReorder: handleReorder,
          onResetView: resetTableState,
          onToggleColumn: toggleColumnVisibility,
          railStart:
            !isCollectionEditing && !showingNewCollectionForm ? (
              <AddNoteButton
                disabled={noCollections || isNewCollection}
                onClick={openCreateNote}
              />
            ) : null,
          reorderAnnouncement,
          reorderRail,
          rows: deferredOrderedNotes,
          rowsCount: orderedNotes.length,
          rowsPending,
          searchColumns,
          selectAllRef,
          selectedIdSet,
          selectedIdsCount: selectedIds.length,
          shellRef: tableShellRef,
          showShortcutsHelp,
          sortDirection,
          sortKey,
          table,
          tagNames,
          deferredRowsCount: deferredOrderedNotes.length,
          toggleAllVisible,
          toggleSort,
          visibleColumnKeys,
        }}
      />
    </section>
  );
}

export { NotesTable };
