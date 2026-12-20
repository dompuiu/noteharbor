import type { ReactNode, RefObject } from "react";
import {
  conditionsFromRoute,
  emptyTableRoute,
  parseTableHash,
} from "../lib/tableRoute";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AddNoteButton } from "./AddNoteButton";
import { NotesTableBody } from "./NotesTableBody";
import type { NotesTableController } from "./NotesTableView";
import { NotesTableLayers } from "./NotesTableLayers";
import type { TableRoute } from "../lib/tableRoute";
import type { ToastHandle } from "../types/ui";
import { hideableColumns } from "../lib/tableColumns";
import { isEmptyLibrary } from "../lib/libraryState";
import { selectedRunFor } from "../lib/noteRuns";
import { useBulkNoteEditing } from "../lib/useBulkNoteEditing";
import { useCollectionRename } from "../lib/useCollectionRename";
import { useConfirmation } from "./ConfirmDialog";
import { useNoteEditorController } from "../lib/useNoteEditorController";
import { useNoteView } from "../lib/useNoteView";
import { useNotesTable } from "../lib/useNotesTable";
import { useTableCommands } from "../lib/useTableCommands";
import { useTableDragScroll } from "../lib/useTableDragScroll";
import { useTableFilters } from "../lib/useTableFilters";
import { useTableFocusGlue } from "../lib/useTableFocusGlue";
import { useTableNoteDeletion } from "../lib/useTableNoteDeletion";
import { useTableNotes } from "../lib/useTableNotes";
import { useTableRefs } from "../lib/useTableRefs";
import { useTableReorder } from "../lib/useTableReorder";
import { useTableRowHandlers } from "../lib/useTableRowHandlers";
import { useTableSelection } from "../lib/useTableSelection";
import { useTableShortcuts } from "../lib/useTableShortcuts";
import { useTableSlideshow } from "../lib/useTableSlideshow";
import { useTableViewState } from "../lib/useTableViewState";
import { useThumbPreview } from "../lib/useThumbPreview";
import { useToastHost } from "./Toast";

import type { NotesTableProps } from "./NotesTable.types";

export type { NotesTableProps } from "./NotesTable.types";

const NotesTable = function NotesTable({
  collection,
  collectionId,
  collections,
  collectionsError,
  loadingCollections,
  onNoteCountChange,
  isNewCollection = false,
  newCollectionName = "",
  onNewCollectionNameChange,
  onSaveNewCollection,
  onCancelNewCollection,
  savingNewCollection = false,
  newCollectionError = "",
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
}: NotesTableProps) {
  const initialRoute = useMemo<TableRoute>(() => {
      if (typeof window === "undefined") {
        return emptyTableRoute();
      }
      return parseTableHash(window.location.hash);
    }, []),
    {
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
    } = useTableRefs(),
    location = useLocation(),
    navigate = useNavigate();
  {
    const currentRoute = useMemo(
        () => parseTableHash(location.hash),
        [location.hash],
      ),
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
      shellToastRef = useToastHost(),
      localToastRef = useRef<ToastHandle | null>(null),
      // The shell host's ref may be a ref object or a callback; the table only
      // Reads `.current`, so narrow it at the boundary.
      toastRef: RefObject<ToastHandle | null> =
        (shellToastRef as RefObject<ToastHandle | null> | undefined) ??
        localToastRef,
      // A hand-off from another table (a move or create that redirected here):
      // The notes to reveal, in the order the move saw them, once this table's
      // Own list has landed. The first id is the one that takes focus.
      pendingHighlightNoteIdsRef = useRef<number[] | undefined>(undefined),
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
          toastRef.current?.show(handoffState.toast);
        }

        const highlightedIds = handoffState.highlightNoteIds ?? [];
        if (highlightedIds.length > 0) {
          pendingHighlightNoteIdsRef.current = highlightedIds;
        } else {
          pendingHighlightNoteIdsRef.current = undefined;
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

    {
      const canMoveNotes = Array.isArray(collections) && collections.length > 1,
        [showShortcutsHelp, setShowShortcutsHelp] = useState<boolean>(false),
        selectAllRef = useRef<HTMLInputElement | null>(null),
        confirmOpenRef = useRef<boolean>(false),
        {
          confirm: requestConfirmation,
          dialog: confirmDialog,
          isOpen: confirmOpen,
        } = useConfirmation();
      useLayoutEffect(() => {
        confirmOpenRef.current = confirmOpen;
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
            conditions,
            notes,
            removedNoteIds,
            sortDirection,
            sortKey,
            visibleColumnKeys,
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
          } = useTableSelection({ notes, orderedNotes });

        let focusTableAnchor = function focusTableAnchor() {
            // With no rows left there is no row to land on. Keeping focus on the
            // Anchor rather than letting it fall to <body> preserves the table's
            // Escape and Tab behaviour.
            tableFocusAnchorRef.current?.focus({ preventScroll: true });
          },
          // Reset view only undoes view state; the column choice is structure and
          // Stays put.
          resetTableState = function resetTableState() {
            clearFiltersAndResetDraft();
            resetSort();
            setSelectedIds([]);
          };

        // The table controller is shared with the All notes screen: cursor, find,
        // Column geometry, the pan gesture and the row models all live in one hook.
        {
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
                // Never run. Reset here so a stale press flag cannot suppress a later
                // Keyboard paint.
                mouseFocusSuppressRef.current = false;
              },
              onSearchAll: clearFiltersAndResetDraft,
              resetKey: collectionId,
              rows: deferredOrderedNotes,
              searchColumns,
            }) as NotesTableController,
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
              scrollRef: tableScrollRef,
              setActiveNoteId,
            } = cursor;
          // The filter reset effects run in the passive phase.
          useLayoutEffect(() => {
            resetColumnScrollRef.current = resetColumnScroll;
          }, [resetColumnScroll, resetColumnScrollRef]);
          {
            const {
                hideThumbPreview,
                setThumbPreviewState,
                showThumbPreview,
                thumbPreviewElementMapRef,
                thumbPreviewState,
              } = useThumbPreview({ tableScrollRef }),
              clearRowCursor = useCallback(() => {
                // The keyboard cursor is focus memory plus paint: both must drop
                // Together so the highlight can never outlive its focus target or
                // Vice versa. The last-focused-row memory is deliberately left alone —
                // It is what lets the editor overlay hand the cursor back on close.
                focusedRowIdRef.current = undefined;
                setActiveNoteId(undefined);
              }, [focusedRowIdRef, setActiveNoteId]),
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
                conditions,
                currentRoute,
                focusRestoreNoteIdRef,
                loading,
                navigate: (url, options) => void navigate(url, options),
                notes,
                orderedNotes,
                pathname: location.pathname,
                resetColumnScroll,
                setActiveNoteId,
                sortDirection,
                sortKey,
              }),
              {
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
                selectedIdsRef,
              }),
              { handleBulkDelete, handleCopyNoteDetails, handleDeleteNote } =
                useTableNoteDeletion({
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
                canMoveNotes,
                clearSelection,
                collectionId,
                loadNotes,
                onNotesRemoved: (noteIds) => {
                  setRemovedNoteIds((current) => [
                    ...new Set([...current, ...noteIds]),
                  ]);
                },
                orderedNotes,
                requestConfirmation,
                selectedIds,
                selectedIdsRef,
                selectedNotes,
                setActionError,
                setNotes,
                showToast: (message) => toastRef.current?.show(message),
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
                confirmOpenRef,
                currentRoute,
                deferredRowFocusNoteIdRef,
                editorCloseFocusRef,
                editorOverlayRef,
                handleDeleteNote,
                isNewCollection,
                lastRowFocusNoteIdRef,
                navigateToTableRoute,
                notes,
                orderedNotes,
                requestConfirmation,
                setActionError,
                setNotes,
                setSelectedIds,
                showToast: (message) => toastRef.current?.show(message),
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
                focusRowByNoteId,
                focusedRowIdRef,
                notes,
                notesCollectionIdRef,
                notesRef,
                reorderRail,
                selectedIdsRef,
                setActionError,
                setNotes,
              }),
              // The bulk bar and Alt+Up/Down share one unit: the whole selection when it
              // Is contiguous, nothing when it has gaps. The run stays computed while an
              // Order save is in flight so the bar's arrows never unmount under focus.
              selectionReorderRun = useMemo(() => {
                if (reorderRail) {
                  return selectedRunFor(notes, selectedIdSet);
                }
                return undefined;
              }, [notes, reorderRail, selectedIdSet]),
              { rowActionsMenuMapRef, rowHandlers } = useTableRowHandlers({
                applyTagFilter,
                focusedRowIdRef,
                handleCopyNoteDetails: (note) =>
                  void handleCopyNoteDetails(note),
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
            // Owns, the handler decides which surface a key belongs to.
            useTableShortcuts({
              activeNoteId,
              announceReorderBlock,
              bulkBarRef,
              canRenameCollection: Boolean(onRenameCollection),
              canReorder,
              cancelCollectionRename,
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
              handleCopyNoteDetails: (note) => void handleCopyNoteDetails(note),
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

            {
              const autoScrollTableShell = useTableDragScroll({
                dragStateRef,
                tableScrollRef,
                tableShellRef,
              });

              let resolvedFrontThumb,
                resolvedMove,
                footerHintValue,
                footerStatusValue,
                railStartValue;
              if (thumbPreviewState) {
                resolvedFrontThumb = rowModelsByNoteId.get(
                  thumbPreviewState.noteId,
                )?.frontThumb;
              } else {
                resolvedFrontThumb = undefined;
              }

              if (moveRequest && collectionId != undefined) {
                resolvedMove = {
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
              } else {
                resolvedMove = undefined;
              }

              if (reorderHint) {
                footerHintValue = (
                  <span className="table-footer-segment">{reorderHint}</span>
                );
              } else {
                footerHintValue = undefined;
              }

              if (reorderLoading) {
                footerStatusValue = (
                  <span className="table-footer-status">
                    Saving manual order...
                  </span>
                );
              } else if (reorderUndoAvailable && reorderUndo) {
                footerStatusValue = (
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
              } else {
                footerStatusValue = undefined;
              }

              if (!isCollectionEditing && !showingNewCollectionForm) {
                railStartValue = (
                  <AddNoteButton
                    disabled={noCollections || isNewCollection}
                    onClick={openCreateNote}
                    shortcut="a"
                  />
                );
              } else {
                railStartValue = undefined;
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
                    frontThumb={resolvedFrontThumb}
                    handleAddBeforeEditingNote={handleAddBeforeEditingNote}
                    handleDeleteEditingNote={handleDeleteEditingNote}
                    handleEditorDirtyChange={handleEditorDirtyChange}
                    handleEditorImagePreviewChange={
                      handleEditorImagePreviewChange
                    }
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
                      guardEditorExit(() =>
                        navigateToAdjacentEdit(nextEditingNoteId),
                      )
                    }
                    onNavigatePrevious={() =>
                      guardEditorExit(() =>
                        navigateToAdjacentEdit(previousEditingNoteId),
                      )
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
                      canMoveSelectionDown:
                        selectionReorderRun?.canMoveDown ?? false,
                      canMoveSelectionUp:
                        selectionReorderRun?.canMoveUp ?? false,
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
            }
          }
        }
      }
    }
  }
};

export { NotesTable };
