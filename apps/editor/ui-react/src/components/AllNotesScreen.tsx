import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  allNotesColumns,
  allNotesDefaultSortKey,
  hideableAllNotesColumns,
  hideableAllNotesColumnKeys,
  lastVisibleAllNotesDataColumnKey,
} from "../lib/allNotesColumns";
import { useAllNotes } from "../lib/useAllNotes";
import { previewKinds } from "../lib/tableRoute";
import { useAllNotesRoute } from "../lib/useAllNotesRoute";
import { useAllNotesTableState } from "../lib/useAllNotesTableState";
import { useAllNotesSlideshow } from "../lib/useAllNotesSlideshow";
import { useCollections } from "../lib/collections";
import { isEditableElement } from "../lib/editableElement";
import { applyNoteView } from "../lib/noteView";
import { collectTagNames } from "../lib/tagNames";
import { useAllNotesCounts } from "../lib/useAllNotesCounts";
import { columnsVisibleIn, searchColumnsFor } from "../lib/tableColumns";
import { AllNotesEmptyContent } from "./AllNotesEmptyContent";
import { AllNotesLoadState } from "./AllNotesLoadState";
import { AllNotesTable } from "./AllNotesTable";
import { useConfirmation } from "./ConfirmDialog";
import { NoteEditForm } from "./NoteEditForm";
import { Slideshow } from "./Slideshow";
import { useToastHost } from "./Toast";
import type {
  Collection,
  FilterCondition,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";

interface ViewInputs {
  collectionId: number | null;
  collectionSortKey: string;
  conditions: FilterCondition[];
  notes: Note[];
  searchColumns: TableColumn[];
  sortDirection: SortDirection;
  sortKey: string | null;
}

export function AllNotesScreen() {
  const {
    collections,
    collectionsError,
    loadingCollections,
    refreshCollections,
  } = useCollections();
  const [creatingNote, setCreatingNote] = useState(false);
  const [editingNote, setEditingNote] = useState<{
    id: number;
    collectionId: number;
  } | null>(null);
  const imagePreviewOpenRef = useRef(false);
  const editorDirtyRef = useRef(false);
  const toastHostRef = useToastHost();
  const {
    confirm,
    dialog: confirmDialog,
    isOpen: confirmOpen,
  } = useConfirmation();
  const handleEditorDirtyChange = useCallback((dirty: boolean) => {
    editorDirtyRef.current = dirty;
  }, []);
  const { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys } =
    useAllNotesTableState();
  const { loadError, notes, notesLoading, reload, reloadToken } = useAllNotes({
    collections,
    collectionsError,
    loadingCollections,
  });
  const route = useAllNotesRoute({
    previewKinds: [...previewKinds],
    savedSort,
    setSavedSort,
  });
  const {
    conditions,
    previewKind,
    slideshowActive,
    slideshowNoteId,
    sortDirection,
    sortKey,
  } = route;

  const selectedCollection =
    collections.find((entry) => entry.id === route.rawCollection) ?? null;
  const selectedCollectionId = selectedCollection?.id ?? null;

  const visibleColumns = useMemo<TableColumn[]>(
    () => columnsVisibleIn(allNotesColumns, visibleColumnKeys),
    [visibleColumnKeys],
  );
  // The All-fields chip and Find only search the columns the collector can
  // see, so a hidden column can never keep hiding rows.
  const searchColumns = useMemo<TableColumn[]>(
    () => searchColumnsFor(visibleColumnKeys),
    [visibleColumnKeys],
  );
  // The sort/filter pass over the whole library is the expensive part of a
  // commit, so it runs against deferred inputs: the chip, sort and collection
  // controls paint first, and the new row set lands in a background render.
  const viewInputs = useMemo<ViewInputs>(
    () => ({
      collectionId: selectedCollectionId,
      collectionSortKey: allNotesDefaultSortKey,
      conditions,
      notes,
      searchColumns,
      sortDirection,
      sortKey,
    }),
    [
      conditions,
      notes,
      searchColumns,
      selectedCollectionId,
      sortDirection,
      sortKey,
    ],
  );
  const deferredView = useDeferredValue(viewInputs);
  const visibleNotes = useMemo(
    () => applyNoteView(deferredView.notes, deferredView),
    [deferredView],
  );
  const deferredConditions = deferredView.conditions;
  const rowsPending = deferredView !== viewInputs;

  const tagNames = useMemo(() => collectTagNames(notes), [notes]);

  const hasActiveFilters =
    Boolean(selectedCollectionId) || conditions.length > 0;
  const shownCount = visibleNotes.length;
  const {
    collectionCount,
    collectionOptions,
    countText,
    scopeText,
    totalCount,
  } = useAllNotesCounts({ collections, notes, shownCount });
  const loading = loadingCollections || notesLoading;
  const displayError = collectionsError || loadError;
  // A library with no notes anywhere is empty even when a stale link carries
  // filters: the empty state must not claim the filters hid things that never
  // existed.
  const emptyLibrary = totalCount === 0;
  // The heading's subtitle: the counts and the scope, as they read above the
  // card.
  const subtitle = `${countText(hasActiveFilters)} ${scopeText}`;
  const canResetView = hasActiveFilters || sortKey != null;
  const lastVisibleDataColumnKey =
    lastVisibleAllNotesDataColumnKey(visibleColumnKeys);

  const slideshowIndex =
    slideshowNoteId == null
      ? -1
      : visibleNotes.findIndex((note) => note.id === slideshowNoteId);
  // A collections refresh replaces the rows the detail cache was filled from,
  // so the cache key covers both the reload counter and the collection set.
  const collectionsKey = collections.map((entry) => entry.id).join(",");
  const { slideshowNotes, slideshowOpen } = useAllNotesSlideshow({
    loading,
    onMissingNote: route.handleCloseSlideshow,
    resetKey: `${reloadToken}:${collectionsKey}`,
    rowsPending,
    slideshowActive,
    slideshowIndex,
    visibleNotes,
  });

  function handleToggleColumn(key: string) {
    const column = allNotesColumns.find((entry) => entry.key === key);

    if (!column?.hideable) {
      return;
    }

    if (!visibleColumnKeys.includes(key)) {
      const restoredColumns = hideableAllNotesColumnKeys.filter(
        (currentKey) =>
          currentKey === key || visibleColumnKeys.includes(currentKey),
      );

      setVisibleColumnKeys(restoredColumns);
      return;
    }

    const remaining = visibleColumnKeys.filter(
      (currentKey) => currentKey !== key,
    );

    if (!remaining.length) {
      return;
    }

    // A hidden column must not keep hiding rows: drop its chips with it.
    if (conditions.some((condition) => condition.field === key)) {
      route.handleConditionsChange((current) =>
        current.filter((condition) => condition.field !== key),
      );
    }

    // The sorted column is about to disappear: fall back to the screen's
    // default collection order so the active sort always names a header.
    if (sortKey === key) {
      setSavedSort({ sortKey: null, sortDirection: "asc" });
      route.clearSortParam();
    }

    setVisibleColumnKeys(remaining);
  }

  function handleOpenNote(note: Note) {
    route.openSlideshow(note.id);
  }

  function handleAddNote() {
    imagePreviewOpenRef.current = false;
    setCreatingNote(true);
  }

  function handleCloseCreateNote() {
    imagePreviewOpenRef.current = false;
    setCreatingNote(false);
  }

  function handleEditNote(noteId: number) {
    const note =
      slideshowNotes.find((entry) => entry.id === noteId) ??
      visibleNotes.find((entry) => entry.id === noteId);

    if (!note) {
      return;
    }

    imagePreviewOpenRef.current = false;
    setEditingNote({ id: noteId, collectionId: note.collection_id });
  }

  const handleCloseEditNote = useCallback(() => {
    imagePreviewOpenRef.current = false;
    setEditingNote(null);
  }, []);

  const guardEditNoteExit = useCallback(
    (action: () => void) => {
      if (confirmOpen) {
        return;
      }

      if (!editorDirtyRef.current) {
        action();
        return;
      }

      void confirm({
        title: "Discard changes?",
        body: "Your changes will be lost.",
        cancelLabel: "Keep editing",
        confirmLabel: "Discard",
      }).then((confirmed: boolean) => {
        if (confirmed) {
          action();
        }
      });
    },
    [confirm, confirmOpen],
  );

  useEffect(() => {
    if (!creatingNote && !editingNote) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      // The Image popover is its own layer; it closes first.
      if (imagePreviewOpenRef.current) {
        return;
      }

      if (
        event.target instanceof Element &&
        event.target.closest(
          "[role='dialog'], [role='menu'], [role='listbox'], " +
            ".select-dropdown, .scrape-conflict-overlay",
        )
      ) {
        return;
      }

      // A focused field takes the first Escape: blurring it keeps the draft.
      if (
        isEditableElement(event.target) &&
        event.target instanceof HTMLElement
      ) {
        event.target.blur();
        return;
      }

      event.preventDefault();

      if (editingNote) {
        guardEditNoteExit(handleCloseEditNote);
        return;
      }

      setCreatingNote(false);
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    confirmOpen,
    creatingNote,
    editingNote,
    guardEditNoteExit,
    handleCloseEditNote,
  ]);

  function handleEditNoteSaved(
    _savedNote: Note,
    _reorderedNotes: Note[] | null,
    _movedToCollection: Collection | null | undefined,
    intent: "return" | "stay" = "return",
  ) {
    if (intent !== "stay") {
      handleCloseEditNote();
      toastHostRef?.current?.show("Note saved", "success");
    }

    reload();
  }

  function handleCreateNoteSaved() {
    imagePreviewOpenRef.current = false;
    setCreatingNote(false);
    reload();
  }

  async function handleRetry() {
    if (collectionsError) {
      await refreshCollections();
      return;
    }

    reload();
  }

  return (
    <section className="screen-stack all-notes-screen">
      <div className="screen-body" inert={slideshowOpen || creatingNote}>
        <div className="panel-heading panel-heading--compact">
          <div className="panel-heading-copy">
            <h1>All notes</h1>
            {displayError ? null : (
              <p className="muted all-notes-subtitle">{subtitle}</p>
            )}
          </div>
        </div>

        {displayError || loading ? (
          <AllNotesLoadState
            error={displayError}
            loading={loading}
            onRetry={handleRetry}
          />
        ) : (
          <AllNotesTable
            allNotes={notes}
            canResetView={canResetView}
            collectionCount={collectionCount}
            collectionOptions={collectionOptions}
            columns={visibleColumns}
            conditions={conditions}
            paintedConditions={deferredConditions}
            emptyContent={
              <AllNotesEmptyContent
                collectionName={selectedCollection?.name ?? null}
                emptyLibrary={emptyLibrary}
                onClearFilters={route.handleClearFilters}
              />
            }
            hasActiveFilters={hasActiveFilters}
            hideableColumns={hideableAllNotesColumns}
            notes={visibleNotes}
            rowsPending={rowsPending}
            onAddNote={handleAddNote}
            onApplyTagFilter={route.handleApplyTagFilter}
            onClearFilters={route.handleClearFilters}
            onCollectionChange={route.handleCollectionChange}
            onConditionsChange={route.handleConditionsChange}
            onOpenNote={handleOpenNote}
            onResetView={route.handleResetView}
            onSearchAll={route.handleClearFilters}
            onSort={route.handleSort}
            onToggleColumn={handleToggleColumn}
            searchColumns={searchColumns}
            selectedCollectionId={selectedCollectionId}
            showToolbar={collectionCount > 0}
            slideshowActive={slideshowActive}
            sortDirection={sortDirection}
            sortKey={sortKey}
            tagNames={tagNames}
            totalCount={totalCount}
            visibleColumnKeys={visibleColumnKeys}
            lastVisibleDataColumnKey={lastVisibleDataColumnKey}
          />
        )}
      </div>

      {creatingNote ? (
        <section className="edit-note-overlay">
          <div className="edit-note-overlay-frame">
            <NoteEditForm
              cancelLabel="Close"
              noteId={null}
              onCancel={handleCloseCreateNote}
              onImagePreviewChange={(open: boolean) => {
                imagePreviewOpenRef.current = open;
              }}
              onSaveSuccess={handleCreateNoteSaved}
              overlay
              selectedCollectionId={null}
              showCounter={false}
            />
          </div>
        </section>
      ) : null}

      {editingNote ? (
        <section className="edit-note-overlay">
          <div className="edit-note-overlay-frame">
            <NoteEditForm
              cancelLabel="Close"
              noteId={editingNote.id}
              onCancel={() => guardEditNoteExit(handleCloseEditNote)}
              onDirtyChange={handleEditorDirtyChange}
              onImagePreviewChange={(open: boolean) => {
                imagePreviewOpenRef.current = open;
              }}
              onSaveSuccess={handleEditNoteSaved}
              overlay
              selectedCollectionId={editingNote.collectionId}
              showCounter={false}
              shortcutsDisabled={confirmOpen}
            />
          </div>
        </section>
      ) : null}

      {slideshowOpen ? (
        <Slideshow
          collectionName="All notes"
          currentIndex={slideshowIndex}
          keyboardDisabled={Boolean(editingNote) || confirmOpen}
          perNoteCollection
          filterConditions={conditions}
          notes={slideshowNotes}
          onChangeIndex={(updater) =>
            route.handleChangeSlideshowIndex(updater, visibleNotes)
          }
          onClose={route.handleCloseSlideshow}
          onClosePreview={route.handleClosePreview}
          onEdit={handleEditNote}
          onJump={(position) =>
            route.handleChangeSlideshowIndex(position - 1, visibleNotes)
          }
          onJumpPreview={(position) =>
            route.jumpToPreview(position, visibleNotes)
          }
          onMovePreview={(offset) => route.movePreview(offset, visibleNotes)}
          onOpenPreview={route.handleOpenPreview}
          onPreviewEnd={() => route.jumpPreview("end", visibleNotes)}
          onPreviewStart={() => route.jumpPreview("start", visibleNotes)}
          previewKind={previewKind}
        />
      ) : null}

      {confirmDialog}
    </section>
  );
}
