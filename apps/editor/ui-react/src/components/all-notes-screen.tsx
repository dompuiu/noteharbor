import {
  type JSX,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AllNotesEmptyContent from "./all-notes-empty-content";
import AllNotesLoadState from "./all-notes-load-state";
import AllNotesTable from "./all-notes-table";
import type DomainTypes from "../types/domain";
import NoteEditForm from "./note-edit-form";
import type { SaveSuccessResult } from "../lib/note-form";
import Slideshow from "./slideshow";
import allNotesColumnsModule from "../lib/all-notes-columns";
import collectTagNames from "../lib/tag-names";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import editableElementModule from "../lib/editable-element";
import noteViewModule from "../lib/note-view";
import tableColumnsModule from "../lib/table-columns";
import tableRouteModule from "../lib/table-route";
import toastModule from "./toast";
import useAllNotes from "../lib/use-all-notes";
import useAllNotesCounts from "../lib/use-all-notes-counts";
import useAllNotesRoute from "../lib/use-all-notes-route";
import useAllNotesSlideshow from "../lib/use-all-notes-slideshow";
import useAllNotesTableState from "../lib/use-all-notes-table-state";

interface ViewInputs {
  readonly collectionId: number | undefined;
  readonly collectionSortKey: string;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notes: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

const {
    allNotesColumns,
    allNotesDefaultSortKey,
    hideableAllNotesColumnKeys,
    hideableAllNotesColumns,
    lastVisibleAllNotesDataColumnKey,
  } = allNotesColumnsModule,
  { columnsVisibleIn, searchColumnsFor } = tableColumnsModule,
  { applyNoteView } = noteViewModule,
  { isEditableElement } = editableElementModule,
  { previewKinds } = tableRouteModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  isOverlayKeyEventTarget = function isOverlayKeyEventTarget(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      event.target instanceof Element &&
      Boolean(
        event.target.closest(
          "[role='dialog'], [role='menu'], [role='listbox'], " +
            ".select-dropdown, .scrape-conflict-overlay",
        ),
      )
    );
  },
  doesBlurEditableKeyTarget = function doesBlurEditableKeyTarget(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (
      !(event.target instanceof HTMLElement) ||
      !isEditableElement(event.target)
    ) {
      return false;
    }

    event.target.blur();
    return true;
  },
  AllNotesHeading = function AllNotesHeading({
    showSubtitle,
    subtitle,
  }: {
    readonly showSubtitle: boolean;
    readonly subtitle: string;
  }): JSX.Element {
    return (
      <div className="panel-heading panel-heading--compact">
        <div className="panel-heading-copy">
          <h1>All notes</h1>
          {showSubtitle && (
            <p className="muted all-notes-subtitle">{subtitle}</p>
          )}
        </div>
      </div>
    );
  },
  NoteEditOverlay = function NoteEditOverlay({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <section className="edit-note-overlay">
        <div className="edit-note-overlay-frame">{children}</div>
      </section>
    );
  },
  AllNotesScreen = function AllNotesScreen(): JSX.Element {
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
      >(),
      imagePreviewOpenReference = useRef(false),
      editorDirtyReference = useRef(false),
      toastHostReference = useToastHost(),
      {
        confirm,
        dialog: confirmDialog,
        isOpen: confirmOpen,
      } = useConfirmation(),
      handleEditorDirtyChange = useCallback((isDirty: boolean) => {
        editorDirtyReference.current = isDirty;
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
      selectedCollectionId = selectedCollection?.id ?? undefined,
      visibleColumns = useMemo<readonly DomainTypes.TableColumn[]>(
        () => columnsVisibleIn(allNotesColumns, visibleColumnKeys),
        [visibleColumnKeys],
      ),
      // The All-fields chip and Find only search the columns the collector can
      // See, so a hidden column can never keep hiding rows.
      searchColumns = useMemo<readonly DomainTypes.TableColumn[]>(
        () => searchColumnsFor(visibleColumnKeys),
        [visibleColumnKeys],
      );
    {
      // The sort/filter pass over the whole library is the expensive part of a
      // Commit, so it runs against deferred inputs: the chip, sort and collection
      // Controls paint first, and the new row set lands in a background render.
      const viewInputs = useMemo<ViewInputs>(() => {
          const returnValue = {
            collectionId: selectedCollectionId,
            collectionSortKey: allNotesDefaultSortKey,
            conditions,
            notes,
            searchColumns,
            sortDirection,
            sortKey,
          };
          return returnValue;
        }, [
          conditions,
          notes,
          searchColumns,
          selectedCollectionId,
          sortDirection,
          sortKey,
        ]),
        deferredView = useDeferredValue(viewInputs),
        visibleNotes = useMemo(
          () => applyNoteView(deferredView.notes, deferredView),
          [deferredView],
        ),
        deferredConditions = deferredView.conditions,
        isRowsPending = deferredView !== viewInputs,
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
        isEmptyLibrary = totalCount === 0,
        // The heading's subtitle: the counts and the scope, as they read above the
        // Card.
        subtitle = `${countText(hasActiveFilters)} ${scopeText}`,
        canResetView = hasActiveFilters || sortKey !== undefined,
        lastVisibleDataColumnKey =
          lastVisibleAllNotesDataColumnKey(visibleColumnKeys),
        slideshowIndex = visibleNotes.findIndex(
          (note) =>
            slideshowNoteId !== undefined && note.id === slideshowNoteId,
        ),
        // A collections refresh replaces the rows the detail cache was filled from,
        // So the cache key covers both the reload counter and the collection set.
        collectionsKey = collections.map((entry) => entry.id).join(","),
        { slideshowNotes, slideshowOpen } = useAllNotesSlideshow({
          loading,
          onMissingNote: route.handleCloseSlideshow,
          resetKey: `${reloadToken}:${collectionsKey}`,
          rowsPending: isRowsPending,
          slideshowActive,
          slideshowIndex,
          visibleNotes,
        }),
        handleCloseEditNote = useCallback(() => {
          imagePreviewOpenReference.current = false;
          setEditingNote(undefined);
        }, [setEditingNote]),
        guardEditNoteExit = useCallback(
          (action: () => void) => {
            if (confirmOpen) {
              return;
            }

            if (!editorDirtyReference.current) {
              action();
              return;
            }

            void confirm({
              body: "Your changes will be lost.",
              cancelLabel: "Keep editing",
              confirmLabel: "Discard",
              title: "Discard changes?",
            }).then((isConfirmed: boolean) => {
              if (isConfirmed) {
                action();
              }
            });
          },
          [confirm, confirmOpen],
        );

      {
        const dropHiddenColumnFilters = function dropHiddenColumnFilters(
            key: string,
          ): void {
            if (conditions.every((condition) => condition.field !== key)) {
              return;
            }

            // A hidden column must not keep hiding rows: drop its chips with it.
            route.handleConditionsChange((current) =>
              current.filter((condition) => condition.field !== key),
            );
          },
          fallbackColumnSort = function fallbackColumnSort(key: string): void {
            if (sortKey !== key) {
              return;
            }

            // The sorted column is about to disappear: fall back to the screen's
            // Default collection order so the active sort always names a header.
            setSavedSort({ sortDirection: "asc", sortKey: undefined });
            route.clearSortParam();
          },
          hideVisibleColumn = function hideVisibleColumn(key: string): void {
            const remaining = visibleColumnKeys.filter(
              (currentKey) => currentKey !== key,
            );

            if (remaining.length === 0) {
              return;
            }

            dropHiddenColumnFilters(key);
            fallbackColumnSort(key);
            setVisibleColumnKeys(remaining);
          },
          handleToggleColumn = function handleToggleColumn(key: string): void {
            const column = allNotesColumns.find((entry) => entry.key === key);

            if (column?.hideable !== true) {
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

            hideVisibleColumn(key);
          },
          handleOpenNote = function handleOpenNote(
            note: DomainTypes.Note,
          ): void {
            route.openSlideshow(note.id);
          },
          handleAddNote = function handleAddNote(): void {
            imagePreviewOpenReference.current = false;
            setCreatingNote(true);
          },
          handleCloseCreateNote = function handleCloseCreateNote(): void {
            imagePreviewOpenReference.current = false;
            setCreatingNote(false);
          },
          handleEditNote = function handleEditNote(noteId: number): void {
            const note =
              slideshowNotes.find((entry) => entry.id === noteId) ??
              visibleNotes.find((entry) => entry.id === noteId);

            if (!note) {
              return;
            }

            imagePreviewOpenReference.current = false;
            setEditingNote({ collectionId: note.collection_id, id: noteId });
          },
          handleEditNoteSaved = function handleEditNoteSaved({
            intent,
          }: SaveSuccessResult): void {
            if (intent !== "stay") {
              handleCloseEditNote();
              toastHostReference?.current?.show("Note saved", "success");
            }

            reload();
          },
          handleCreateNoteSaved = function handleCreateNoteSaved(): void {
            imagePreviewOpenReference.current = false;
            setCreatingNote(false);
            reload();
          },
          handleRetry = async function handleRetry(): Promise<void> {
            if (collectionsError) {
              await refreshCollections();
              return;
            }

            reload();
          },
          content = (function selectContent(): JSX.Element {
            if (displayError || loading) {
              return (
                <AllNotesLoadState
                  error={displayError}
                  loading={loading}
                  onRetry={() => {
                    void handleRetry();
                  }}
                />
              );
            }
            return (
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
                    emptyLibrary={isEmptyLibrary}
                    onClearFilters={route.handleClearFilters}
                  />
                }
                hasActiveFilters={hasActiveFilters}
                hideableColumns={hideableAllNotesColumns}
                notes={visibleNotes}
                rowsPending={isRowsPending}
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
          })();

        useEffect(() => {
          const handleKeyDown = function handleKeyDown(
            event: LockedDOMKeyboardEvent,
          ): void {
            if (
              event.key !== "Escape" ||
              imagePreviewOpenReference.current ||
              isOverlayKeyEventTarget(event) ||
              doesBlurEditableKeyTarget(event)
            ) {
              return;
            }

            event.preventDefault();

            if (editingNote) {
              guardEditNoteExit(handleCloseEditNote);
              return;
            }

            setCreatingNote(false);
          };

          if (creatingNote || editingNote) {
            addEventListener("keydown", handleKeyDown);
          }

          return (): void => {
            removeEventListener("keydown", handleKeyDown);
          };
        }, [
          confirmOpen,
          creatingNote,
          editingNote,
          guardEditNoteExit,
          handleCloseEditNote,
        ]);

        return (
          <section className="screen-stack all-notes-screen">
            <div className="screen-body" inert={slideshowOpen || creatingNote}>
              <AllNotesHeading
                showSubtitle={!displayError}
                subtitle={subtitle}
              />

              {content}
            </div>

            {creatingNote && (
              <NoteEditOverlay>
                <NoteEditForm
                  cancelLabel="Close"
                  noteId={undefined}
                  onCancel={handleCloseCreateNote}
                  onImagePreviewChange={(isOpen: boolean) => {
                    imagePreviewOpenReference.current = isOpen;
                  }}
                  onSaveSuccess={handleCreateNoteSaved}
                  overlay
                  selectedCollectionId={undefined}
                  showCounter={false}
                />
              </NoteEditOverlay>
            )}

            {editingNote && (
              <NoteEditOverlay>
                <NoteEditForm
                  cancelLabel="Close"
                  noteId={editingNote.id}
                  onCancel={() => {
                    guardEditNoteExit(handleCloseEditNote);
                  }}
                  onDirtyChange={handleEditorDirtyChange}
                  onImagePreviewChange={(isOpen: boolean) => {
                    imagePreviewOpenReference.current = isOpen;
                  }}
                  onSaveSuccess={handleEditNoteSaved}
                  overlay
                  selectedCollectionId={editingNote.collectionId}
                  showCounter={false}
                  shortcutsDisabled={confirmOpen}
                />
              </NoteEditOverlay>
            )}

            {slideshowOpen && (
              <Slideshow
                collectionName="All notes"
                currentIndex={slideshowIndex}
                keyboardDisabled={Boolean(editingNote) || confirmOpen}
                perNoteCollection
                filterConditions={conditions}
                notes={slideshowNotes}
                onChangeIndex={(updater) => {
                  route.handleChangeSlideshowIndex(updater, visibleNotes);
                }}
                onClose={route.handleCloseSlideshow}
                onClosePreview={route.handleClosePreview}
                onEdit={handleEditNote}
                onJump={(position) => {
                  route.handleChangeSlideshowIndex(position - 1, visibleNotes);
                }}
                onJumpPreview={(position) => {
                  route.jumpToPreview(position, visibleNotes);
                }}
                onMovePreview={(offset) => {
                  route.movePreview(offset, visibleNotes);
                }}
                onOpenPreview={route.handleOpenPreview}
                onPreviewEnd={() => route.jumpPreview("end", visibleNotes)}
                onPreviewStart={() => route.jumpPreview("start", visibleNotes)}
                previewKind={previewKind}
              />
            )}

            {confirmDialog}
          </section>
        );
      }
    }
  };

export default AllNotesScreen;
