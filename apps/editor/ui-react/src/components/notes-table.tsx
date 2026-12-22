import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import tableRouteModule, { type TableRoute } from "../lib/table-route";
import { useLocation, useNavigate } from "react-router-dom";
import AddNoteButton from "./add-note-button";
import NotesTableBody from "./notes-table-body";
import type { NotesTableController } from "./notes-table-view";
import NotesTableLayers from "./notes-table-layers";
import type UiTypes from "../types/ui";
import chooseLazy from "../lib/choose-lazy";
import confirmDialogModule from "./confirm-dialog";
import isEmptyLibrary from "../lib/library-state";
import noteRunsModule from "../lib/note-runs";
import tableColumnsModule from "../lib/table-columns";
import toastModule from "./toast";
import useBulkNoteEditing from "../lib/use-bulk-note-editing";
import useCollectionRename from "../lib/use-collection-rename";
import useNoteEditorController from "../lib/use-note-editor-controller";
import useNoteView from "../lib/use-note-view";
import useNotesTable from "../lib/use-notes-table";
import useTableCommands from "../lib/use-table-commands";
import useTableDragScroll from "../lib/use-table-drag-scroll";
import useTableFilters from "../lib/use-table-filters";
import useTableFocusGlue from "../lib/use-table-focus-glue";
import useTableNoteDeletion from "../lib/use-table-note-deletion";
import useTableNotes from "../lib/use-table-notes";
import useTableReferences from "../lib/use-table-references";
import useTableReorder from "../lib/use-table-reorder";
import useTableRowHandlers from "../lib/use-table-row-handlers";
import useTableSelection from "../lib/use-table-selection";
import useTableShortcuts from "../lib/use-table-shortcuts";
import useTableSlideshow from "../lib/use-table-slideshow";
import useTableViewState from "../lib/use-table-view-state";
import useThumbPreview from "../lib/use-thumb-preview";

import type NotesTableProperties from "./notes-table.types";

const { conditionsFromRoute, emptyTableRoute, parseTableHash } =
    tableRouteModule,
  { hideableColumns } = tableColumnsModule,
  { selectedRunFor } = noteRunsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  clearCursorSelection = function clearCursorSelection(
    focusedRowIdReference: NotesTableController["cursor"]["focusedRowIdRef"],
    setActiveNoteId: NotesTableController["cursor"]["setActiveNoteId"],
  ): void {
    focusedRowIdReference.current = undefined;
    setActiveNoteId(undefined);
  },
  useNotesTableData = function useNotesTableData({
    collectionId,
    collections,
    collectionsError,
    currentRoute,
    initialRoute,
    loadingCollections,
    location,
    onNoteCountChange,
  }: Pick<
    NotesTableProperties,
    | "collectionId"
    | "collections"
    | "collectionsError"
    | "loadingCollections"
    | "onNoteCountChange"
  > & {
    currentRoute: TableRoute;
    initialRoute: TableRoute;
    location: ReturnType<typeof useLocation>;
  }) {
    const {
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
      } = useTableReferences(),
      navigate = useNavigate(),
      {
        applyTagFilter,
        clearAllFilters,
        clearFiltersAndResetDraft,
        conditions,
        handleConditionsChange,
        hasActiveFilters,
        setConditions,
      } = useTableFilters({
        collectionId,
        currentRoute,
        filterBarRef,
        initialConditions: () => conditionsFromRoute(initialRoute),
        resetColumnScrollRef,
      }),
      // Table structure — sort and visible columns — is one saved, per-collection
      // Preference. Filters, search and selection are not: they are seeded from a
      // Slideshow URL when it carries context and otherwise start empty.
      {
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
        initialRoute,
        loadingCollections,
        setConditions,
      }),
      {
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
      }),
      [actionError, setActionError] = useState(""),
      // The toast owns its message and timer; the table only tells it when to
      // Show one. Messages go through the shell's host, so the sidebar and every
      // Other chrome surface share the same card. A table rendered on its own
      // Mounts its own host instead; the shell's presence removes the local one,
      // So the app never shows two.
      shellToastReference = useToastHost(),
      localToastReference = useRef<UiTypes.ToastHandle | null>(null),
      toastReference = shellToastReference ?? localToastReference,
      // A hand-off from another table (a move or create that redirected here):
      // The notes to reveal, in the order the move saw them, once this table's
      // Own list has landed. The first id is the one that takes focus.
      pendingHighlightNoteIdsReference = useRef<number[] | undefined>(
        undefined,
      ),
      // A move or a create that switched collections lands here with a one-shot
      // Hand-off: the toast to show on this table, and the notes to reveal. It
      // Also reopens the destination fresh: default sort, no filters, no search.
      // The route state is cleared at once so a refresh or a back-navigation does
      // Not replay it.
      handoffState = location.state as
        | {
            toast?: ReactNode;
            highlightNoteIds?: number[];
          }
        | undefined,
      consumeHandoff = useEffectEvent(() => {
        if (!handoffState) {
          return;
        }

        if (handoffState.toast) {
          toastReference.current?.show(handoffState.toast);
        }

        const highlightedIds = handoffState.highlightNoteIds ?? [];
        if (highlightedIds.length > 0) {
          pendingHighlightNoteIdsReference.current = highlightedIds;
        } else {
          pendingHighlightNoteIdsReference.current = undefined;
        }

        resetSort();

        void navigate(
          `${location.pathname}${location.search}${location.hash}`,
          {
            replace: true,
            state: undefined,
          },
        );
      });

    useEffect(() => {
      if (!handoffState) {
        return;
      }

      consumeHandoff();
    }, [handoffState]);

    return {
      actionError,
      applyTagFilter,
      bulkBarRef,
      bumpCollectionNoteCount,
      clearAllFilters,
      clearFiltersAndResetDraft,
      conditions,
      currentRoute,
      deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef,
      dragStateRef,
      editorCloseFocusRef,
      editorOverlayRef,
      escapeResumeNoteIdRef,
      filterBarRef,
      focusRestoreNoteIdRef,
      handleConditionsChange,
      hasActiveFilters,
      lastRowFocusNoteIdRef,
      loadError,
      loadNotes,
      loading,
      localToastRef: localToastReference,
      location,
      mouseFocusSuppressRef,
      navigate,
      notes,
      notesCollectionIdRef,
      notesRef,
      pendingHighlightNoteIdsRef: pendingHighlightNoteIdsReference,
      resetColumnScrollRef,
      resetSort,
      retryNotesLoad,
      setActionError,
      setConditions,
      setNotes,
      shellToastRef: shellToastReference,
      sortDirection,
      sortKey,
      tableFocusAnchorRef,
      tableScreenRef,
      tableShellRef,
      toastRef: toastReference,
      toggleColumnVisibility,
      toggleSort,
      visibleColumnKeys,
    };
  },
  useNotesTableUiState = function useNotesTableUiState(
    {
      collection,
      collectionId,
      collections,
      collectionsError,
      isNewCollection = false,
      loadingCollections,
      onCancelNewCollection,
      onDeleteCollection,
      onRenameCollection,
      onSaveNewCollection,
    }: Pick<
      NotesTableProperties,
      | "collection"
      | "collectionId"
      | "collections"
      | "collectionsError"
      | "isNewCollection"
      | "loadingCollections"
      | "onCancelNewCollection"
      | "onDeleteCollection"
      | "onRenameCollection"
      | "onSaveNewCollection"
    >,
    data: ReturnType<typeof useNotesTableData>,
  ) {
    const canMoveNotes = Array.isArray(collections) && collections.length > 1,
      [showShortcutsHelp, setShowShortcutsHelp] = useState<boolean>(false),
      selectAllReference = useRef<HTMLInputElement | null>(null),
      confirmOpenReference = useRef<boolean>(false),
      {
        confirm: requestConfirmation,
        dialog: confirmDialog,
        isOpen: confirmOpen,
      } = useConfirmation();
    useLayoutEffect(() => {
      confirmOpenReference.current = confirmOpen;
    }, [confirmOpen]);

    {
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
        }),
        // An empty library is not an outage; a failed load keeps its inline
        // `collectionsError` instead.
        noCollections = isEmptyLibrary({
          collections,
          collectionsError,
          loadingCollections,
        }),
        [removedNoteIds, setRemovedNoteIds] = useState<number[]>([]),
        {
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
          conditions: data.conditions,
          notes: data.notes,
          removedNoteIds,
          sortDirection: data.sortDirection,
          sortKey: data.sortKey,
          visibleColumnKeys: data.visibleColumnKeys,
        }),
        {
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
        } = useTableSelection({ notes: data.notes, orderedNotes }),
        focusTableAnchor = function focusTableAnchor() {
          // With no rows left there is no row to land on. Keeping focus on the
          // Anchor rather than letting it fall to <body> preserves the table's
          // Escape and Tab behaviour.
          data.tableFocusAnchorRef.current?.focus({ preventScroll: true });
        },
        // Reset view only undoes view state; the column choice is structure and
        // Stays put.
        resetTableState = function resetTableState() {
          data.clearFiltersAndResetDraft();
          data.resetSort();
          setSelectedIds([]);
        };

      return {
        allVisibleSelected,
        canMoveNotes,
        cancelCollectionRename,
        clearSelection,
        collectionActionError,
        collectionNameFieldRef,
        collectionRenameDraft,
        collectionRenameErrorId,
        collectionRenameFieldRef,
        collectionTitleButtonRef,
        confirmDialog,
        confirmOpen,
        confirmOpenRef: confirmOpenReference,
        deferredConditions,
        deferredOrderedNotes,
        focusTableAnchor,
        handleCollectionRenameKeyDown,
        handleDeleteCollectionAction,
        handleNewCollectionNameKeyDown,
        handleNewCollectionSubmit,
        lastVisibleDataColumnKey,
        noCollections,
        orderedNotes,
        renamingCollection,
        reorderHint,
        reorderRail,
        requestConfirmation,
        resetTableState,
        rowsPending,
        savingCollectionRename,
        searchColumns,
        selectAllRef: selectAllReference,
        selectedIdSet,
        selectedIds,
        selectedIdsRef,
        selectedNotes,
        selectionTabArmedRef,
        setCollectionActionError,
        setCollectionRenameDraft,
        setRemovedNoteIds,
        setSelectedIds,
        setShowShortcutsHelp,
        showShortcutsHelp,
        showingNewCollectionForm,
        someVisibleSelected,
        startCollectionRename,
        submitCollectionRename,
        toggleAllVisible,
        toggleNote,
        visibleColumns,
      };
    }
  },
  useNotesTableController = function useNotesTableController(
    { collectionId }: Pick<NotesTableProperties, "collectionId">,
    data: ReturnType<typeof useNotesTableData>,
    ui: ReturnType<typeof useNotesTableUiState>,
  ) {
    const mouseFocusSuppressReference = data.mouseFocusSuppressRef,
      { resetColumnScrollRef } = data,
      table = useNotesTable({
        allRows: data.notes,
        columns: ui.visibleColumns,
        conditions: ui.deferredConditions,
        hasActiveFilters: data.hasActiveFilters,
        indexRows: ui.orderedNotes,
        measureDeps: [data.loading, data.loadError],
        onFocusAnchor: ui.focusTableAnchor,
        onPanEnd: () => {
          // A pan captures the pointer to the scroller, so the row's mouseup may
          // Never run. Reset here so a stale press flag cannot suppress a later
          // Keyboard paint.
          mouseFocusSuppressReference.current = false;
        },
        onSearchAll: data.clearFiltersAndResetDraft,
        resetKey: collectionId,
        rows: ui.deferredOrderedNotes,
        searchColumns: ui.searchColumns,
      }),
      columnPan = table.columnPan,
      {
        columnPan: { panColumnsBy, panColumnsToEdge, resetColumnScroll },
        cursor,
        find,
        rowModelsByNoteId,
      } = table,
      {
        activeNoteId,
        focusRowByNoteId,
        focusedRowIdRef,
        moveRowFocus: moveCursorFocus,
        pageRows: pageCursor,
        rowElementMapRef,
        rowVirtualizer,
        scrollRef: tableScrollReference,
        setActiveNoteId,
      } = cursor,
      clearRowCursor = useCallback(() => {
        // The keyboard cursor is focus memory plus paint: both must drop
        // Together so the highlight can never outlive its focus target or
        // Vice versa. The last-focused-row memory is deliberately left alone —
        // It is what lets the editor overlay hand the cursor back on close.
        clearCursorSelection(focusedRowIdRef, setActiveNoteId);
      }, [focusedRowIdRef, setActiveNoteId]);
    // The filter reset effects run in the passive phase.
    useLayoutEffect(() => {
      resetColumnScrollRef.current = resetColumnScroll;
    }, [resetColumnScroll, resetColumnScrollRef]);

    return {
      activeNoteId,
      clearRowCursor,
      columnPan,
      cursor,
      find,
      focusRowByNoteId,
      focusedRowIdRef,
      moveCursorFocus,
      pageCursor,
      panColumnsBy,
      panColumnsToEdge,
      resetColumnScroll,
      rowElementMapRef,
      rowModelsByNoteId,
      rowVirtualizer,
      setActiveNoteId,
      table,
      tableScrollRef: tableScrollReference,
    };
  },
  useNotesTableInteractions = function useNotesTableInteractions({
    controller,
    data,
    props: { collectionId, isNewCollection = false },
    ui,
  }: {
    controller: ReturnType<typeof useNotesTableController>;
    data: ReturnType<typeof useNotesTableData>;
    props: Pick<NotesTableProperties, "collectionId" | "isNewCollection">;
    ui: ReturnType<typeof useNotesTableUiState>;
  }) {
    const {
        hideThumbPreview,
        setThumbPreviewState,
        showThumbPreview,
        thumbPreviewElementMapRef,
        thumbPreviewState,
      } = useThumbPreview({ tableScrollRef: controller.tableScrollRef }),
      {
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
        slideshowFilterConditions,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        slideshowRoute,
        slideshowRouteActive,
      } = useTableSlideshow({
        collectionId,
        conditions: data.conditions,
        currentRoute: data.currentRoute,
        focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
        loading: data.loading,
        navigate: (url, options) => void data.navigate(url, options),
        notes: data.notes,
        orderedNotes: ui.orderedNotes,
        pathname: data.location.pathname,
        resetColumnScroll: controller.resetColumnScroll,
        setActiveNoteId: controller.setActiveNoteId,
        sortDirection: data.sortDirection,
        sortKey: data.sortKey,
      }),
      {
        bulkBarExitNoteId,
        focusRowActionsButtonByNoteId,
        focusRowCheckboxByNoteId,
        landFocusAfterDelete,
        moveRowFocus,
        pageTable,
      } = useTableCommands({
        activeNoteId: controller.activeNoteId,
        cursor: controller.cursor,
        deferredAnchorFocusRef: data.deferredAnchorFocusRef,
        deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
        filterBarRef: data.filterBarRef,
        focusTableAnchor: ui.focusTableAnchor,
        moveCursorFocus: controller.moveCursorFocus,
        orderedNotes: ui.orderedNotes,
        pageCursor: controller.pageCursor,
        selectedIdsRef: ui.selectedIdsRef,
      }),
      { handleBulkDelete, handleCopyNoteDetails, handleDeleteNote } =
        useTableNoteDeletion({
          collectionId,
          deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
          landFocusAfterDelete,
          loadNotes: data.loadNotes,
          notes: data.notes,
          orderedNotes: ui.orderedNotes,
          pendingSlideshowLandingRef,
          requestConfirmation: ui.requestConfirmation,
          selectedIdSet: ui.selectedIdSet,
          selectedIds: ui.selectedIds,
          setActionError: data.setActionError,
          setNotes: data.setNotes,
          setSelectedIds: ui.setSelectedIds,
          slideshowNotes,
        }),
      {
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
        canMoveNotes: ui.canMoveNotes,
        clearSelection: ui.clearSelection,
        collectionId,
        loadNotes: data.loadNotes,
        onNotesRemoved: (noteIds) => {
          ui.setRemovedNoteIds((current) => {
            const nextIds = new Set(current);
            for (const noteId of noteIds) {
              nextIds.add(noteId);
            }
            return [...nextIds];
          });
        },
        orderedNotes: ui.orderedNotes,
        requestConfirmation: ui.requestConfirmation,
        selectedIds: ui.selectedIds,
        selectedIdsRef: ui.selectedIdsRef,
        selectedNotes: ui.selectedNotes,
        setActionError: data.setActionError,
        setNotes: data.setNotes,
        showToast: (message) => data.toastRef.current?.show(message),
      }),
      {
        closeEditorRef,
        createPositionMode,
        createPositionReferenceId,
        currentEditingNotePosition,
        editingNoteId,
        editorOverlayOpen,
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
        openCreateNoteOverSlideshow,
        openEditor,
        previousEditingNoteId,
        resetEditorOverlayScroll,
        totalNotesInEditorList,
      } = useNoteEditorController({
        confirmOpenRef: ui.confirmOpenRef,
        currentRoute: data.currentRoute,
        deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
        editorCloseFocusRef: data.editorCloseFocusRef,
        editorOverlayRef: data.editorOverlayRef,
        handleDeleteNote,
        isNewCollection,
        lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
        navigateToTableRoute,
        notes: data.notes,
        orderedNotes: ui.orderedNotes,
        requestConfirmation: ui.requestConfirmation,
        setActionError: data.setActionError,
        setNotes: data.setNotes,
        setSelectedIds: ui.setSelectedIds,
        showToast: (message) => data.toastRef.current?.show(message),
        slideshowNotes,
        slideshowRoute,
        slideshowRouteActive,
      }),
      {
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
        focusRowByNoteId: controller.focusRowByNoteId,
        focusedRowIdRef: controller.focusedRowIdRef,
        notes: data.notes,
        notesCollectionIdRef: data.notesCollectionIdRef,
        notesRef: data.notesRef,
        reorderRail: ui.reorderRail,
        selectedIdsRef: ui.selectedIdsRef,
        setActionError: data.setActionError,
        setNotes: data.setNotes,
      });

    return {
      announceReorderBlock,
      applyOwnership,
      applyTags,
      bulkBarExitNoteId,
      bulkOwnershipButtonRef,
      bulkTagsButtonRef,
      canReorder,
      changeSlideshowIndex,
      clearRowCursor: controller.clearRowCursor,
      closeEditorRef,
      closeOwnershipPanel,
      closePreview,
      closeSlideshow,
      closeTagsPanel,
      createPositionMode,
      createPositionReferenceId,
      currentEditingNotePosition,
      editingNoteId,
      editorOverlayOpen,
      focusRowActionsButtonByNoteId,
      focusRowCheckboxByNoteId,
      guardEditorExit,
      handleAddBeforeEditingNote,
      handleBulkDelete,
      handleClearAllTags,
      handleCopyNoteDetails,
      handleDeleteEditingNote,
      handleDeleteNote,
      handleEditorDirtyChange,
      handleEditorImagePreviewChange,
      handleKeyboardReorder,
      handleMoveStayed,
      handleReorder,
      handleRowReorder,
      handleSaveEditedNote,
      handleSelectionReorder,
      handleUndoReorder,
      hideThumbPreview,
      jumpEditorToPosition,
      jumpPreview,
      jumpToPreview,
      landFocusAfterDelete,
      movePreview,
      moveRequest,
      moveRowFocus,
      navigateToAdjacentEdit,
      navigateToTableRoute,
      nextEditingNoteId,
      openCreateNote,
      openCreateNoteAfter,
      openCreateNoteOverSlideshow,
      openEditor,
      openMoveForNote,
      openMoveForSelection,
      openPreview,
      openSlideshow,
      ownershipError,
      ownershipOpen,
      ownershipSaving,
      pageTable,
      pendingSlideshowLandingRef,
      previousEditingNoteId,
      reorderAnnouncement,
      reorderLoading,
      reorderSaveInFlightRef,
      reorderUndo,
      reorderUndoAvailable,
      resetEditorOverlayScroll,
      setMoveRequest,
      setThumbPreviewState,
      showThumbPreview,
      slideshowFilterConditions,
      slideshowIndex,
      slideshowNotes,
      slideshowOpen,
      slideshowRoute,
      slideshowRouteActive,
      tagVocabulary,
      tagVocabularyError,
      tagVocabularyLoading,
      tagsError,
      tagsOpen,
      tagsSaving,
      thumbPreviewElementMapRef,
      thumbPreviewState,
      toggleOwnershipPanel,
      toggleTagsPanel,
      totalNotesInEditorList,
    };
  },
  useNotesTableRowState = function useNotesTableRowState({
    controller,
    data,
    interactions,
    ui,
  }: {
    controller: ReturnType<typeof useNotesTableController>;
    data: ReturnType<typeof useNotesTableData>;
    interactions: ReturnType<typeof useNotesTableInteractions>;
    ui: ReturnType<typeof useNotesTableUiState>;
  }) {
    // The bulk bar and Alt+Up/Down share one unit: the whole selection when it
    // Is contiguous, nothing when it has gaps. The run stays computed while an
    // Order save is in flight so the bar's arrows never unmount under focus.
    const selectionReorderRun = chooseLazy(
        ui.reorderRail,
        () => selectedRunFor(data.notes, ui.selectedIdSet),
        (): undefined => {},
      ),
      { rowActionsMenuMapRef, rowHandlers } = useTableRowHandlers({
        applyTagFilter: data.applyTagFilter,
        focusedRowIdRef: controller.focusedRowIdRef,
        handleCopyNoteDetails: (note) =>
          void interactions.handleCopyNoteDetails(note),
        handleDeleteNote: interactions.handleDeleteNote,
        handleRowReorder: interactions.handleRowReorder,
        hideThumbPreview: interactions.hideThumbPreview,
        lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
        mouseFocusSuppressRef: data.mouseFocusSuppressRef,
        openCreateNoteAfter: interactions.openCreateNoteAfter,
        openEditor: interactions.openEditor,
        openMoveForNote: interactions.openMoveForNote,
        openSlideshow: interactions.openSlideshow,
        registerRowElement: controller.cursor.registerRowElement,
        setActiveNoteId: controller.setActiveNoteId,
        showThumbPreview: interactions.showThumbPreview,
        thumbPreviewElementMapRef: interactions.thumbPreviewElementMapRef,
        toggleNote: ui.toggleNote,
      });

    return { rowActionsMenuMapRef, rowHandlers, selectionReorderRun };
  },
  resolveFrontThumb = function resolveFrontThumb(
    thumbPreviewState: ReturnType<typeof useThumbPreview>["thumbPreviewState"],
    rowModelsByNoteId: NotesTableController["rowModelsByNoteId"],
  ) {
    if (!thumbPreviewState) {
      return;
    }
    return rowModelsByNoteId.get(thumbPreviewState.noteId)?.frontThumb;
  },
  resolveMoveRequest = function resolveMoveRequest({
    bumpCollectionNoteCount,
    collectionId,
    collections,
    handleMoveStayed,
    moveRequest,
    notes,
    onNoteCountChange,
    setMoveRequest,
  }: {
    bumpCollectionNoteCount: ReturnType<
      typeof useTableNotes
    >["bumpCollectionNoteCount"];
    collectionId: number | undefined;
    collections: NotesTableProperties["collections"];
    handleMoveStayed: ReturnType<typeof useBulkNoteEditing>["handleMoveStayed"];
    moveRequest: ReturnType<typeof useBulkNoteEditing>["moveRequest"];
    notes: ReturnType<typeof useTableNotes>["notes"];
    onNoteCountChange: NotesTableProperties["onNoteCountChange"];
    setMoveRequest: ReturnType<typeof useBulkNoteEditing>["setMoveRequest"];
  }) {
    if (!moveRequest || collectionId == undefined) {
      return;
    }
    return {
      collections,
      currentCollectionId: collectionId,
      noteIds: moveRequest.noteIds,
      onClose: () => setMoveRequest(undefined),
      onMoved: (destinationId: number, movedCount: number) => {
        // Both sides of the move: this table drops the rows and the
        // Destination gains them, whether the move stays here or
        // Opens the destination's table next.
        onNoteCountChange?.(
          collectionId,
          Math.max(0, notes.length - movedCount),
        );
        bumpCollectionNoteCount(destinationId, movedCount);
      },
      onStayed: handleMoveStayed,
    };
  },
  resolveFooterHint = function resolveFooterHint(
    reorderHint: string | undefined,
  ): ReactNode {
    if (reorderHint) {
      return <span className="table-footer-segment">{reorderHint}</span>;
    }
    return;
  },
  resolveFooterStatus = function resolveFooterStatus({
    handleUndoReorder,
    reorderLoading,
    reorderUndo,
    reorderUndoAvailable,
  }: {
    handleUndoReorder: ReturnType<typeof useTableReorder>["handleUndoReorder"];
    reorderLoading: boolean;
    reorderUndo: ReturnType<typeof useTableReorder>["reorderUndo"];
    reorderUndoAvailable: boolean;
  }): ReactNode {
    if (reorderLoading) {
      return (
        <span className="table-footer-status">Saving manual order...</span>
      );
    }
    if (reorderUndoAvailable && reorderUndo) {
      return (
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
      );
    }
    return;
  },
  resolveRailStart = function resolveRailStart({
    isCollectionEditing,
    isNewCollection,
    noCollections,
    openCreateNote,
    showingNewCollectionForm,
  }: {
    isCollectionEditing: boolean;
    isNewCollection: boolean;
    noCollections: boolean;
    openCreateNote: () => void;
    showingNewCollectionForm: boolean;
  }): ReactNode {
    if (!isCollectionEditing && !showingNewCollectionForm) {
      return (
        <AddNoteButton
          disabled={noCollections || isNewCollection}
          onClick={openCreateNote}
          shortcut="a"
        />
      );
    }
    return;
  },
  NotesTableScreen = function NotesTableScreen({
    collection,
    collectionId,
    collections,
    collectionsError,
    loadingCollections,
    onNoteCountChange,
    isNewCollection = false,
    draftCollectionName = "",
    onNewCollectionNameChange,
    onCancelNewCollection,
    savingNewCollection = false,
    draftCollectionError = "",
    onRenameCollection,
    onDeleteCollection,
    isCollectionEditing = false,
    collectionEditName = "",
    onCollectionEditNameChange,
    onCollectionEditNameBlur,
    onCollectionEditNameKeyDown,
    collectionEditFieldRef,
    collectionEditError = "",
    onSaveCollectionEdit,
    onCancelCollectionEdit,
    onDeleteCollectionEdit,
    savingCollectionEdit = false,
    deletingCollectionEdit = false,
    canSaveCollectionEdit = false,
    collectionEditDialog,
    controller,
    data,
    interactions,
    rowState,
    ui,
  }: NotesTableProperties & {
    controller: ReturnType<typeof useNotesTableController>;
    data: ReturnType<typeof useNotesTableData>;
    interactions: ReturnType<typeof useNotesTableInteractions>;
    rowState: ReturnType<typeof useNotesTableRowState>;
    ui: ReturnType<typeof useNotesTableUiState>;
  }) {
    const autoScrollTableShell = useTableDragScroll({
        dragStateRef: data.dragStateRef,
        tableScrollRef: controller.tableScrollRef,
        tableShellRef: data.tableShellRef,
      }),
      {
        actionError,
        bulkBarRef,
        bumpCollectionNoteCount,
        clearAllFilters,
        conditions,
        currentRoute,
        dragStateRef,
        editorOverlayRef,
        filterBarRef,
        handleConditionsChange,
        hasActiveFilters,
        loadError,
        loading,
        localToastRef,
        notes,
        retryNotesLoad,
        setActionError,
        shellToastRef,
        sortDirection,
        sortKey,
        tableFocusAnchorRef,
        tableScreenRef,
        tableShellRef,
        toggleColumnVisibility,
        toggleSort,
        visibleColumnKeys,
      } = data,
      {
        allVisibleSelected,
        canMoveNotes,
        cancelCollectionRename,
        clearSelection,
        collectionActionError,
        collectionNameFieldRef,
        collectionRenameDraft,
        collectionRenameErrorId,
        collectionRenameFieldRef,
        collectionTitleButtonRef,
        confirmDialog,
        confirmOpen,
        deferredOrderedNotes,
        handleCollectionRenameKeyDown,
        handleDeleteCollectionAction,
        handleNewCollectionNameKeyDown,
        handleNewCollectionSubmit,
        lastVisibleDataColumnKey,
        noCollections,
        orderedNotes,
        reorderHint,
        reorderRail,
        renamingCollection,
        resetTableState,
        rowsPending,
        savingCollectionRename,
        searchColumns,
        selectAllRef,
        selectedIdSet,
        selectedIds,
        selectedNotes,
        selectionTabArmedRef,
        setCollectionActionError,
        setCollectionRenameDraft,
        setShowShortcutsHelp,
        showShortcutsHelp,
        showingNewCollectionForm,
        startCollectionRename,
        submitCollectionRename,
        toggleAllVisible,
        visibleColumns,
      } = ui,
      { find, rowModelsByNoteId, table } = controller,
      {
        applyOwnership,
        applyTags,
        bulkBarExitNoteId,
        bulkOwnershipButtonRef,
        bulkTagsButtonRef,
        canReorder,
        changeSlideshowIndex,
        closeEditorRef,
        closeOwnershipPanel,
        closePreview,
        closeSlideshow,
        closeTagsPanel,
        createPositionMode,
        createPositionReferenceId,
        currentEditingNotePosition,
        editingNoteId,
        editorOverlayOpen,
        focusRowActionsButtonByNoteId,
        focusRowCheckboxByNoteId,
        guardEditorExit,
        handleAddBeforeEditingNote,
        handleBulkDelete,
        handleClearAllTags,
        handleDeleteEditingNote,
        handleEditorDirtyChange,
        handleEditorImagePreviewChange,
        handleMoveStayed,
        handleReorder,
        handleSaveEditedNote,
        handleSelectionReorder,
        handleUndoReorder,
        jumpEditorToPosition,
        jumpPreview,
        jumpToPreview,
        movePreview,
        moveRequest,
        navigateToAdjacentEdit,
        nextEditingNoteId,
        openCreateNote,
        openCreateNoteOverSlideshow,
        openEditor,
        openMoveForSelection,
        openPreview,
        ownershipError,
        ownershipOpen,
        ownershipSaving,
        previousEditingNoteId,
        reorderAnnouncement,
        reorderLoading,
        reorderUndo,
        reorderUndoAvailable,
        resetEditorOverlayScroll,
        setMoveRequest,
        setThumbPreviewState,
        slideshowFilterConditions,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        tagVocabulary,
        tagVocabularyError,
        tagVocabularyLoading,
        tagsError,
        tagsOpen,
        tagsSaving,
        thumbPreviewState,
        toggleOwnershipPanel,
        toggleTagsPanel,
        totalNotesInEditorList,
      } = interactions,
      { rowHandlers, selectionReorderRun } = rowState,
      resolvedFrontThumb = resolveFrontThumb(
        thumbPreviewState,
        rowModelsByNoteId,
      ),
      resolvedMove = resolveMoveRequest({
        bumpCollectionNoteCount,
        collectionId,
        collections,
        handleMoveStayed,
        moveRequest,
        notes,
        onNoteCountChange,
        setMoveRequest,
      }),
      footerHintValue = resolveFooterHint(reorderHint),
      footerStatusValue = resolveFooterStatus({
        handleUndoReorder,
        reorderLoading,
        reorderUndo,
        reorderUndoAvailable,
      }),
      railStartValue = resolveRailStart({
        isCollectionEditing,
        isNewCollection,
        noCollections,
        openCreateNote,
        showingNewCollectionForm,
      });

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
          frontThumb={resolvedFrontThumb}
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
          onCancelEditor={() =>
            guardEditorExit(() => closeEditorRef.current?.())
          }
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
          onThumbPreviewError={() => setThumbPreviewState(undefined)}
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
            selectionContiguous: selectionReorderRun != undefined,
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
            draftCollectionError,
            draftCollectionName,
            handleCollectionRenameKeyDown,
            handleDeleteCollectionAction,
            handleNewCollectionNameKeyDown,
            handleNewCollectionSubmit,
            isCollectionEditing,
            isNewCollection,
            loadingCollections,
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
            submitCollectionRename: (event) => {
              void submitCollectionRename(event);
            },
          }}
          inert={editorOverlayOpen || slideshowOpen}
          localToastRef={localToastRef}
          move={resolvedMove}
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
            tagVocabulary,
            tagVocabularyError,
            tagVocabularyLoading,
            tagsButtonRef: bulkTagsButtonRef,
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
            footerHint: footerHintValue,
            footerStatus: footerStatusValue,
            hideableColumns,
            lastVisibleDataColumnKey,
            loading,
            onCloseShortcuts: () => setShowShortcutsHelp(false),
            onConditionsChange: handleConditionsChange,
            onDragOver: autoScrollTableShell,
            onReorder: handleReorder,
            onResetView: resetTableState,
            onToggleColumn: toggleColumnVisibility,
            railStart: railStartValue,
            reorderAnnouncement,
            reorderRail,
            rows: deferredOrderedNotes,
            rowsCount: orderedNotes.length,
            rowsPending,
            searchColumns,
            selectAllRef,
            selectedIdSet,
            shellRef: tableShellRef,
            showShortcutsHelp,
            sortDirection,
            sortKey,
            table,
            toggleAllVisible,
            toggleSort,
            visibleColumnKeys,
          }}
        />
      </section>
    );
  },
  NotesTable = function NotesTable(properties: NotesTableProperties) {
    const initialRoute = useMemo<TableRoute>(() => {
        if (typeof window === "undefined") {
          return emptyTableRoute();
        }
        return parseTableHash(globalThis.location.hash);
      }, []),
      location = useLocation(),
      currentRoute = parseTableHash(location.hash),
      data = useNotesTableData({
        ...properties,
        currentRoute,
        initialRoute,
        location,
      }),
      ui = useNotesTableUiState(properties, data),
      controller = useNotesTableController(properties, data, ui),
      interactions = useNotesTableInteractions({
        controller,
        data,
        props: properties,
        ui,
      }),
      rowState = useNotesTableRowState({
        controller,
        data,
        interactions,
        ui,
      });

    useTableFocusGlue({
      allVisibleSelected: ui.allVisibleSelected,
      clearRowCursor: interactions.clearRowCursor,
      collectionId: properties.collectionId,
      conditions: data.conditions,
      cursor: controller.cursor,
      deferredAnchorFocusRef: data.deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      editorCloseFocusRef: data.editorCloseFocusRef,
      editorOverlayOpen: interactions.editorOverlayOpen,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
      focusRowByNoteId: controller.focusRowByNoteId,
      focusTableAnchor: ui.focusTableAnchor,
      lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
      loading: data.loading,
      notesCollectionIdRef: data.notesCollectionIdRef,
      orderedNotes: ui.orderedNotes,
      pendingHighlightNoteIdsRef: data.pendingHighlightNoteIdsRef,
      pendingSlideshowLandingRef: interactions.pendingSlideshowLandingRef,
      resetColumnScroll: controller.resetColumnScroll,
      rowVirtualizer: controller.rowVirtualizer,
      rowsPending: ui.rowsPending,
      selectAllRef: ui.selectAllRef,
      selectionTabArmedRef: ui.selectionTabArmedRef,
      slideshowRouteActive: interactions.slideshowRouteActive,
      someVisibleSelected: ui.someVisibleSelected,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
      tableScrollRef: controller.tableScrollRef,
    });

    useTableShortcuts({
      activeNoteId: controller.activeNoteId,
      announceReorderBlock: interactions.announceReorderBlock,
      bulkBarRef: data.bulkBarRef,
      canRenameCollection: Boolean(properties.onRenameCollection),
      canReorder: interactions.canReorder,
      cancelCollectionRename: ui.cancelCollectionRename,
      clearRowCursor: interactions.clearRowCursor,
      clearSelection: ui.clearSelection,
      collection: properties.collection,
      collectionId: properties.collectionId,
      confirmOpenRef: ui.confirmOpenRef,
      editorOverlayOpen: interactions.editorOverlayOpen,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      findHandleShortcut: controller.find.handleShortcut,
      focusFilterBar: () => data.filterBarRef.current?.focus(),
      focusRowByNoteId: controller.focusRowByNoteId,
      focusTableAnchor: ui.focusTableAnchor,
      focusedRowIdRef: controller.focusedRowIdRef,
      handleCopyNoteDetails: (note) =>
        void interactions.handleCopyNoteDetails(note),
      handleDeleteNote: interactions.handleDeleteNote,
      handleKeyboardReorder: interactions.handleKeyboardReorder,
      hasActiveFilters: data.hasActiveFilters,
      isCollectionEditing: Boolean(properties.isCollectionEditing),
      isNewCollection: Boolean(properties.isNewCollection),
      moveRowFocus: interactions.moveRowFocus,
      noCollections: ui.noCollections,
      onCancelCollectionEdit: properties.onCancelCollectionEdit,
      openCreateNote: interactions.openCreateNote,
      openCreateNoteAfter: interactions.openCreateNoteAfter,
      openEditor: interactions.openEditor,
      openSlideshow: interactions.openSlideshow,
      orderedNotes: ui.orderedNotes,
      pageTable: interactions.pageTable,
      panColumnsBy: controller.panColumnsBy,
      panColumnsToEdge: controller.panColumnsToEdge,
      renamingCollection: ui.renamingCollection,
      reorderHint: ui.reorderHint,
      reorderRail: ui.reorderRail,
      reorderSaveInFlightRef: interactions.reorderSaveInFlightRef,
      rowActionsMenuMapRef: rowState.rowActionsMenuMapRef,
      rowElementMapRef: controller.rowElementMapRef,
      savingCollectionRename: ui.savingCollectionRename,
      selectAllRef: ui.selectAllRef,
      selectedIdsRef: ui.selectedIdsRef,
      selectionTabArmedRef: ui.selectionTabArmedRef,
      setConditions: data.setConditions,
      setShowShortcutsHelp: ui.setShowShortcutsHelp,
      showShortcutsHelp: ui.showShortcutsHelp,
      slideshowRouteActive: interactions.slideshowRouteActive,
      startCollectionRename: ui.startCollectionRename,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
      tableScreenRef: data.tableScreenRef,
      tableShellRef: data.tableShellRef,
    });

    return (
      <NotesTableScreen
        {...properties}
        controller={controller}
        data={data}
        interactions={interactions}
        rowState={rowState}
        ui={ui}
      />
    );
  };

export default NotesTable;
