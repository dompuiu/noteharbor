import type { JSX } from "react";
import NotesTableLayers from "./notes-table-layers";
import type NotesTableScreenProperties from "./notes-table-screen.types";
import notesTableResolversModule from "./notes-table-resolvers";

const { resolveFrontThumb } = notesTableResolversModule,
  NotesTableScreenLayers = function NotesTableScreenLayers(
    properties: Readonly<NotesTableScreenProperties>,
  ): JSX.Element {
    const {
        collection,
        collectionId,
        controller: { rowModelsByNoteId },
        data: { currentRoute, editorOverlayRef, setActionError },
        interactions: {
          changeSlideshowIndex,
          closeEditorRef,
          closePreview,
          closeSlideshow,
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
          jumpPreview,
          jumpToPreview,
          movePreview,
          navigateToAdjacentEdit,
          nextEditingNoteId,
          openCreateNoteOverSlideshow,
          openEditor,
          openPreview,
          previousEditingNoteId,
          resetEditorOverlayScroll,
          setThumbPreviewState,
          slideshowFilterConditions,
          slideshowIndex,
          slideshowNotes,
          slideshowOpen,
          thumbPreviewState,
          totalNotesInEditorList,
        },
        ui: { confirmDialog, confirmOpen },
      } = properties,
      resolvedFrontThumb = resolveFrontThumb(
        thumbPreviewState,
        rowModelsByNoteId,
      );

    return (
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
        onCancelEditor={() => {
          guardEditorExit(() => closeEditorRef.current?.());
        }}
        onCopyError={setActionError}
        onEdit={openEditor}
        onEditorReady={resetEditorOverlayScroll}
        onJumpEditor={jumpEditorToPosition}
        onNavigateNext={() => {
          guardEditorExit(() => {
            navigateToAdjacentEdit(nextEditingNoteId);
          });
        }}
        onNavigatePrevious={() => {
          guardEditorExit(() => {
            navigateToAdjacentEdit(previousEditingNoteId);
          });
        }}
        onOpenPreview={openPreview}
        onThumbPreviewError={() => {
          setThumbPreviewState(undefined);
        }}
        previousEditingNoteId={previousEditingNoteId}
        shortcutsDisabled={confirmOpen}
        slideshowIndex={slideshowIndex}
        slideshowOpen={slideshowOpen}
        thumbPreview={thumbPreviewState}
        totalNotesInEditorList={totalNotesInEditorList}
      />
    );
  };

export default NotesTableScreenLayers;
