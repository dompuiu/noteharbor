import { type JSX, useEffect } from "react";
import AllNotesEmptyContent from "./all-notes-empty-content";
import AllNotesLoadState from "./all-notes-load-state";
import AllNotesTable from "./all-notes-table";
import NoteEditForm from "./note-edit-form";
import Slideshow from "./slideshow";
import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesScreenKeyboardModule from "./all-notes-screen-keyboard";
import useAllNotesScreenActions from "./use-all-notes-screen-actions";
import useAllNotesScreenData from "./use-all-notes-screen-data";

const { hideableAllNotesColumns } = allNotesColumnsModule,
  { doesBlurEditableKeyTarget, isOverlayKeyEventTarget } =
    allNotesScreenKeyboardModule,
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
    const data = useAllNotesScreenData(),
      actions = useAllNotesScreenActions(data);
    {
      const {
          canResetView,
          collectionCount,
          collectionOptions,
          conditions,
          confirmDialog,
          confirmOpen,
          creatingNote,
          deferredConditions,
          displayError,
          editingNote,
          handleEditorDirtyChange,
          hasActiveFilters,
          imagePreviewOpenReference,
          isEmptyLibrary,
          isRowsPending,
          lastVisibleDataColumnKey,
          loading,
          notes,
          previewKind,
          route,
          searchColumns,
          selectedCollection,
          selectedCollectionId,
          setCreatingNote,
          setImagePreviewOpen,
          slideshowActive,
          slideshowIndex,
          slideshowNotes,
          slideshowOpen,
          sortDirection,
          sortKey,
          subtitle,
          tagNames,
          totalCount,
          visibleColumnKeys,
          visibleColumns,
          visibleNotes,
        } = data,
        {
          guardEditNoteExit,
          handleAddNote,
          handleCloseCreateNote,
          handleCloseEditNote,
          handleCreateNoteSaved,
          handleEditNote,
          handleEditNoteSaved,
          handleOpenNote,
          handleRetry,
          handleToggleColumn,
        } = actions,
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
        imagePreviewOpenReference,
        setCreatingNote,
        setImagePreviewOpen,
      ]);

      return (
        <section className="screen-stack all-notes-screen">
          <div className="screen-body" inert={slideshowOpen || creatingNote}>
            <AllNotesHeading showSubtitle={!displayError} subtitle={subtitle} />

            {content}
          </div>

          {creatingNote && (
            <NoteEditOverlay>
              <NoteEditForm
                cancelLabel="Close"
                noteId={undefined}
                onCancel={handleCloseCreateNote}
                onImagePreviewChange={(isOpen: boolean) => {
                  setImagePreviewOpen(isOpen);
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
                  setImagePreviewOpen(isOpen);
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
  };

export default AllNotesScreen;
