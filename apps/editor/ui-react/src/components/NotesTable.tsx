import {
  useCallback,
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
import { useNoteView } from "../lib/useNoteView";
import { useTableRefs } from "../lib/useTableRefs";
import { useTableFilters } from "../lib/useTableFilters";
import {
  conditionsFromRoute,
  emptyTableRoute,
  parseTableHash,
} from "../lib/tableRoute";
import type { TableRoute } from "../lib/tableRoute";
import { defaultSortKey, hideableColumns } from "../lib/tableColumns";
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
  const {
    bulkBarRef,
    currentRouteRef,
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
  } = useTableRefs();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    applyTagFilter,
    clearAllFilters,
    clearFiltersAndResetDraft,
    conditions,
    handleConditionsChange,
    hasActiveFilters,
    setConditions,
  } = useTableFilters({
    collectionId,
    currentRouteRef,
    filterBarRef,
    initialConditions: conditionsFromRoute(initialRouteRef.current),
    resetColumnScrollRef,
  });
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
  const currentRoute = useMemo(
    () => parseTableHash(location.hash),
    [location.hash],
  );
  // Latest route for effects that must not re-run on route changes (e.g.
  // the filter reset below, which answers only to collection changes).
  currentRouteRef.current = currentRoute;
  const {
    deferredConditions,
    deferredOrderedNotes,
    lastVisibleDataColumnKey,
    orderedNotes,
    reorderHint,
    reorderRail,
    rowsPending,
    searchColumns,
    visibleColumns,
  } = useNoteView({
    conditions,
    isDefaultOrder:
      sortKey === defaultSortKey && sortDirection === "asc",
    notes,
    sortDirection,
    sortKey,
    visibleColumnKeys,
  });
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
  function focusTableAnchor() {
    // With no rows left there is no row to land on. Keeping focus on the
    // anchor rather than letting it fall to <body> preserves the table's
    // Escape and Tab behaviour.
    tableFocusAnchorRef.current?.focus({ preventScroll: true });
  }

  // Reset view only undoes view state; the column choice is structure and
  // stays put.
  function resetTableState() {
    clearFiltersAndResetDraft();
    resetSort();
    setSelectedIds([]);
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
  resetColumnScrollRef.current = resetColumnScroll;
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
    bulkBarExitNoteId,
    focusRowActionsButtonByNoteId,
    focusRowCheckboxByNoteId,
    landFocusAfterDelete,
    moveRowFocus,
    pageTable,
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
    selectedIdsRef,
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
          notes,
          notesCount: notes.length,
          onClearFilters: clearAllFilters,
          onCreateNote: openCreateNote,
          onRetryLoad: retryNotesLoad,
          shownCount: deferredOrderedNotes.length,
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
          columns: visibleColumns,
          conditions,
          dragStateRef,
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
