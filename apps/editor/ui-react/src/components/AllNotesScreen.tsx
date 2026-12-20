import type {
  Collection,
  FilterCondition,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";
import {
  allNotesColumns,
  allNotesDefaultSortKey,
  hideableAllNotesColumnKeys,
  hideableAllNotesColumns,
  lastVisibleAllNotesDataColumnKey,
} from "../lib/allNotesColumns";
import { columnsVisibleIn, searchColumnsFor } from "../lib/tableColumns";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AllNotesEmptyContent } from "./AllNotesEmptyContent";
import { AllNotesLoadState } from "./AllNotesLoadState";
import { AllNotesTable } from "./AllNotesTable";
import { NoteEditForm } from "./NoteEditForm";
import { Slideshow } from "./Slideshow";
import { applyNoteView } from "../lib/noteView";
import { collectTagNames } from "../lib/tagNames";
import { isEditableElement } from "../lib/editableElement";
import { previewKinds } from "../lib/tableRoute";
import { useAllNotes } from "../lib/useAllNotes";
import { useAllNotesCounts } from "../lib/useAllNotesCounts";
import { useAllNotesRoute } from "../lib/useAllNotesRoute";
import { useAllNotesSlideshow } from "../lib/useAllNotesSlideshow";
import { useAllNotesTableState } from "../lib/useAllNotesTableState";
import { useCollections } from "../lib/collections";
import { useConfirmation } from "./ConfirmDialog";
import { useToastHost } from "./Toast";

interface ViewInputs {
  collectionId: number | undefined;
  collectionSortKey: string;
  conditions: FilterCondition[];
  notes: Note[];
  searchColumns: TableColumn[];
  sortDirection: SortDirection;
  sortKey: string | undefined;
}

export const AllNotesScreen = function AllNotesScreen() {
  const {
      collections,
      collectionsError,
      loadingCollections,
      refreshCollections,
    } = useCollections(),
    [creatingNote, setCreatingNote] = useState(false),
    [editingNote, setEditingNote] = useState<
      | {
          id: number;
          collectionId: number;
        }
      | undefined
    >(undefined),
    imagePreviewOpenRef = useRef(false),
    editorDirtyRef = useRef(false),
    toastHostRef = useToastHost(),
    { confirm, dialog: confirmDialog, isOpen: confirmOpen } = useConfirmation(),
    handleEditorDirtyChange = useCallback((dirty: boolean) => {
      editorDirtyRef.current = dirty;
    }, []),
    { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys } =
      useAllNotesTableState(),
    { loadError, notes, notesLoading, reload, reloadToken } = useAllNotes({
      collections,
      collectionsError,
      loadingCollections,
    }),
    route = useAllNotesRoute({
      previewKinds: [...previewKinds],
      savedSort,
      setSavedSort,
    }),
    {
      conditions,
      previewKind,
      slideshowActive,
      slideshowNoteId,
      sortDirection,
      sortKey,
    } = route,
    selectedCollection =
      collections.find((entry) => entry.id === route.rawCollection) ??
      undefined,
    selectedCollectionId = selectedCollection?.id ?? undefined;
  {
    const visibleColumns = useMemo<TableColumn[]>(
        () => columnsVisibleIn(allNotesColumns, visibleColumnKeys),
        [visibleColumnKeys],
      ),
      // The All-fields chip and Find only search the columns the collector can
      // See, so a hidden column can never keep hiding rows.
      searchColumns = useMemo<TableColumn[]>(
        () => searchColumnsFor(visibleColumnKeys),
        [visibleColumnKeys],
      );
    // The sort/filter pass over the whole library is the expensive part of a
    // Commit, so it runs against deferred inputs: the chip, sort and collection
    // Controls paint first, and the new row set lands in a background render.
    {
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
        ),
        deferredView = useDeferredValue(viewInputs),
        visibleNotes = useMemo(
          () => applyNoteView(deferredView.notes, deferredView),
          [deferredView],
        ),
        deferredConditions = deferredView.conditions,
        rowsPending = deferredView !== viewInputs,
        tagNames = useMemo(() => collectTagNames(notes), [notes]),
        hasActiveFilters =
          Boolean(selectedCollectionId) || conditions.length > 0,
        shownCount = visibleNotes.length,
        {
          collectionCount,
          collectionOptions,
          countText,
          scopeText,
          totalCount,
        } = useAllNotesCounts({ collections, notes, shownCount }),
        loading = loadingCollections || notesLoading,
        displayError = collectionsError || loadError,
        // A library with no notes anywhere is empty even when a stale link carries
        // Filters: the empty state must not claim the filters hid things that never
        // Existed.
        emptyLibrary = totalCount === 0,
        // The heading's subtitle: the counts and the scope, as they read above the
        // Card.
        subtitle = `${countText(hasActiveFilters)} ${scopeText}`,
        canResetView = hasActiveFilters || sortKey != undefined,
        lastVisibleDataColumnKey =
          lastVisibleAllNotesDataColumnKey(visibleColumnKeys),
        slideshowIndex = visibleNotes.findIndex(
          (note) => slideshowNoteId != undefined && note.id === slideshowNoteId,
        ),
        // A collections refresh replaces the rows the detail cache was filled from,
        // So the cache key covers both the reload counter and the collection set.
        collectionsKey = collections.map((entry) => entry.id).join(","),
        { slideshowNotes, slideshowOpen } = useAllNotesSlideshow({
          loading,
          onMissingNote: route.handleCloseSlideshow,
          resetKey: `${reloadToken}:${collectionsKey}`,
          rowsPending,
          slideshowActive,
          slideshowIndex,
          visibleNotes,
        });

      let handleToggleColumn = function handleToggleColumn(key: string) {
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

          {
            const remaining = visibleColumnKeys.filter(
              (currentKey) => currentKey !== key,
            );

            if (remaining.length === 0) {
              return;
            }

            // A hidden column must not keep hiding rows: drop its chips with it.
            if (conditions.some((condition) => condition.field === key)) {
              route.handleConditionsChange((current) =>
                current.filter((condition) => condition.field !== key),
              );
            }

            // The sorted column is about to disappear: fall back to the screen's
            // Default collection order so the active sort always names a header.
            if (sortKey === key) {
              setSavedSort({ sortDirection: "asc", sortKey: undefined });
              route.clearSortParam();
            }

            setVisibleColumnKeys(remaining);
          }
        },
        handleOpenNote = function handleOpenNote(note: Note) {
          route.openSlideshow(note.id);
        },
        handleAddNote = function handleAddNote() {
          imagePreviewOpenRef.current = false;
          setCreatingNote(true);
        },
        handleCloseCreateNote = function handleCloseCreateNote() {
          imagePreviewOpenRef.current = false;
          setCreatingNote(false);
        },
        handleEditNote = function handleEditNote(noteId: number) {
          const note =
            slideshowNotes.find((entry) => entry.id === noteId) ??
            visibleNotes.find((entry) => entry.id === noteId);

          if (!note) {
            return;
          }

          imagePreviewOpenRef.current = false;
          setEditingNote({ collectionId: note.collection_id, id: noteId });
        };

      {
        const handleCloseEditNote = useCallback(() => {
          imagePreviewOpenRef.current = false;
          setEditingNote(undefined);
        }, [setEditingNote]);
        {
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
                body: "Your changes will be lost.",
                cancelLabel: "Keep editing",
                confirmLabel: "Discard",
                title: "Discard changes?",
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
              return;
            }

            const handleKeyDown = function handleKeyDown(event: KeyboardEvent) {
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
            };

            window.addEventListener("keydown", handleKeyDown);

            return () => window.removeEventListener("keydown", handleKeyDown);
          }, [
            confirmOpen,
            creatingNote,
            editingNote,
            guardEditNoteExit,
            handleCloseEditNote,
          ]);

          let handleEditNoteSaved = function handleEditNoteSaved(
              _savedNote: Note,
              _reorderedNotes: Note[] | undefined,
              _movedToCollection: Collection | undefined,
              intent: "return" | "stay" = "return",
            ) {
              if (intent !== "stay") {
                handleCloseEditNote();
                toastHostRef?.current?.show("Note saved", "success");
              }

              reload();
            },
            handleCreateNoteSaved = function handleCreateNoteSaved() {
              imagePreviewOpenRef.current = false;
              setCreatingNote(false);
              reload();
            },
            handleRetry = async function handleRetry() {
              if (collectionsError) {
                await refreshCollections();
                return;
              }

              reload();
            },
            content;

          if (displayError || loading) {
            content = (
              <AllNotesLoadState
                error={displayError}
                loading={loading}
                onRetry={handleRetry}
              />
            );
          } else {
            content = (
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
                    collectionName={selectedCollection?.name ?? undefined}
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
            );
          }
          return (
            <section className="screen-stack all-notes-screen">
              <div
                className="screen-body"
                inert={slideshowOpen || creatingNote}
              >
                <div className="panel-heading panel-heading--compact">
                  <div className="panel-heading-copy">
                    <h1>All notes</h1>
                    {!displayError && (
                      <p className="muted all-notes-subtitle">{subtitle}</p>
                    )}
                  </div>
                </div>

                {content}
              </div>

              {Boolean(creatingNote) && (
                <section className="edit-note-overlay">
                  <div className="edit-note-overlay-frame">
                    <NoteEditForm
                      cancelLabel="Close"
                      noteId={undefined}
                      onCancel={handleCloseCreateNote}
                      onImagePreviewChange={(open: boolean) => {
                        imagePreviewOpenRef.current = open;
                      }}
                      onSaveSuccess={handleCreateNoteSaved}
                      overlay
                      selectedCollectionId={undefined}
                      showCounter={false}
                    />
                  </div>
                </section>
              )}

              {editingNote && (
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
              )}

              {Boolean(slideshowOpen) && (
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
                  onMovePreview={(offset) =>
                    route.movePreview(offset, visibleNotes)
                  }
                  onOpenPreview={route.handleOpenPreview}
                  onPreviewEnd={() => route.jumpPreview("end", visibleNotes)}
                  onPreviewStart={() =>
                    route.jumpPreview("start", visibleNotes)
                  }
                  previewKind={previewKind}
                />
              )}

              {confirmDialog}
            </section>
          );
        }
      }
    }
  }
};
