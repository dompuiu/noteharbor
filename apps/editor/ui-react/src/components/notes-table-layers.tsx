import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import NoteEditorOverlay from "./note-editor-overlay";
import type { SaveSuccessHandler } from "../lib/note-form";
import Slideshow from "./slideshow";
import { createPortal } from "react-dom";

// The floating preview's classes never change; keeping them in one constant
// Stops the line drifting past the file's 80-column wrap.
const floatingThumbClass =
    "table-thumb-preview table-thumb-preview--floating is-visible",
  // The two overlay layers above the table (the slideshow and the Note editor)
  // Plus the header's floating thumbnail preview and the confirmation dialog.
  NotesTableLayers = function NotesTableLayers({
    changeSlideshowIndex,
    closePreview,
    closeSlideshow,
    collection,
    collectionId,
    confirmDialog,
    createPositionMode,
    createPositionReferenceId,
    currentEditingNotePosition,
    currentPreviewKind,
    editorOverlayOpen,
    editorOverlayRef,
    editingNoteId,
    filterConditions,
    frontThumb,
    handleAddBeforeEditingNote,
    handleDeleteEditingNote,
    handleEditorDirtyChange,
    handleEditorImagePreviewChange,
    handleSaveEditedNote,
    jumpPreview,
    jumpToPreview,
    movePreview,
    nextEditingNoteId,
    notes,
    onAdd,
    onCancelEditor,
    onCopyError,
    onEdit,
    onEditorReady,
    onJumpEditor,
    onNavigateNext,
    onNavigatePrevious,
    onOpenPreview,
    onThumbPreviewError,
    previousEditingNoteId,
    shortcutsDisabled,
    slideshowIndex,
    slideshowOpen,
    thumbPreview,
    totalNotesInEditorList,
  }: NotesTableLayersProperties): JSX.Element {
    return (
      <>
        {confirmDialog}

        {thumbPreview?.top !== undefined &&
          thumbPreview.left !== undefined &&
          createPortal(
            <span
              className={floatingThumbClass}
              style={{
                left: thumbPreview.left,
                top: thumbPreview.top,
              }}
            >
              <img
                alt=""
                onError={onThumbPreviewError}
                src={frontThumb ?? undefined}
              />
            </span>,
            document.body,
          )}

        {slideshowOpen && (
          <Slideshow
            collectionName={collection?.name}
            currentIndex={slideshowIndex}
            filterConditions={filterConditions}
            keyboardDisabled={editorOverlayOpen}
            notes={notes}
            onAdd={onAdd}
            onChangeIndex={changeSlideshowIndex}
            onClose={closeSlideshow}
            onCopy={onCopyError}
            onEdit={onEdit}
            onJump={(position) => {
              changeSlideshowIndex(position - 1);
            }}
            onOpenPreview={onOpenPreview}
            onClosePreview={closePreview}
            onMovePreview={movePreview}
            onJumpPreview={jumpToPreview}
            onPreviewEnd={() => jumpPreview("end")}
            onPreviewStart={() => jumpPreview("start")}
            previewKind={currentPreviewKind}
          />
        )}

        {editorOverlayOpen && (
          <NoteEditorOverlay
            collectionId={collectionId}
            currentNotePosition={currentEditingNotePosition}
            editorOverlayRef={editorOverlayRef}
            initialPositionMode={createPositionMode}
            initialPositionReferenceId={createPositionReferenceId}
            nextNoteId={nextEditingNoteId}
            noteId={editingNoteId}
            onAddBefore={handleAddBeforeEditingNote}
            onCancel={onCancelEditor}
            onDelete={handleDeleteEditingNote}
            onDirtyChange={handleEditorDirtyChange}
            onImagePreviewChange={handleEditorImagePreviewChange}
            onJumpToPosition={onJumpEditor}
            onNavigateNext={onNavigateNext}
            onNavigatePrevious={onNavigatePrevious}
            onReady={onEditorReady}
            onSaveSuccess={handleSaveEditedNote}
            previousNoteId={previousEditingNoteId}
            shortcutsDisabled={shortcutsDisabled}
            totalNotesInView={totalNotesInEditorList}
          />
        )}
      </>
    );
  };

interface NotesTableLayersProperties {
  readonly changeSlideshowIndex: (
    updater: number | ((currentIndex: number) => number),
  ) => void;
  readonly closePreview: (noteId: number) => void;
  readonly closeSlideshow: () => void;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number | undefined;
  readonly confirmDialog: LockedReactNode;
  readonly createPositionMode: "after" | "before" | "end";
  readonly createPositionReferenceId: number | undefined;
  readonly currentEditingNotePosition: number | undefined;
  readonly currentPreviewKind: string | undefined;
  readonly editorOverlayOpen: boolean;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly editingNoteId: number | undefined;
  readonly filterConditions: readonly DomainTypes.FilterCondition[];
  readonly frontThumb: string | undefined;
  readonly handleAddBeforeEditingNote: () => void;
  readonly handleDeleteEditingNote: () => void | Promise<void>;
  readonly handleEditorDirtyChange: (isDirty: boolean) => void;
  readonly handleEditorImagePreviewChange: (isOpen: boolean) => void;
  readonly handleSaveEditedNote: SaveSuccessHandler;
  readonly jumpPreview: (edge: "start" | "end") => boolean;
  readonly jumpToPreview: (position: number) => void;
  readonly movePreview: (offset: number) => void;
  readonly nextEditingNoteId: number | undefined;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAdd: (noteId: number) => void;
  readonly onCancelEditor: () => void;
  readonly onCopyError: (message: string) => void;
  readonly onEdit: (noteId: number) => void;
  readonly onEditorReady: () => void;
  readonly onJumpEditor: (position: number) => void;
  readonly onNavigateNext: () => void;
  readonly onNavigatePrevious: () => void;
  readonly onOpenPreview: (noteId: number, kind: string) => void;
  readonly onThumbPreviewError: () => void;
  readonly previousEditingNoteId: number | undefined;
  readonly shortcutsDisabled: boolean;
  readonly slideshowIndex: number;
  readonly slideshowOpen: boolean;
  readonly thumbPreview:
    | {
        readonly left: number | undefined;
        readonly noteId: number;
        readonly top: number | undefined;
      }
    | undefined;
  readonly totalNotesInEditorList: number;
}

export default NotesTableLayers;
