import type { ReactNode, RefObject } from "react";
import type DomainTypes from "../types/domain";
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
  }: NotesTableLayersProperties) {
    return (
      <>
        {confirmDialog}

        {thumbPreview?.top != undefined &&
          thumbPreview.left != undefined &&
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

        {Boolean(slideshowOpen) && (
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
            onJump={(position) => changeSlideshowIndex(position - 1)}
            onOpenPreview={onOpenPreview}
            onClosePreview={closePreview}
            onMovePreview={movePreview}
            onJumpPreview={jumpToPreview}
            onPreviewEnd={() => jumpPreview("end")}
            onPreviewStart={() => jumpPreview("start")}
            previewKind={currentPreviewKind}
          />
        )}

        {Boolean(editorOverlayOpen) && (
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
  changeSlideshowIndex: (
    updater: number | ((currentIndex: number) => number),
  ) => void;
  closePreview: (noteId: number) => void;
  closeSlideshow: () => void;
  collection: DomainTypes.Collection | undefined;
  collectionId: number | undefined;
  confirmDialog: ReactNode;
  createPositionMode: "after" | "before" | "end";
  createPositionReferenceId: number | undefined;
  currentEditingNotePosition: number | undefined;
  currentPreviewKind: string | undefined;
  editorOverlayOpen: boolean;
  editorOverlayRef: RefObject<HTMLElement | null>;
  editingNoteId: number | undefined;
  filterConditions: DomainTypes.FilterCondition[];
  frontThumb: string | undefined;
  handleAddBeforeEditingNote: () => void;
  handleDeleteEditingNote: () => void | Promise<void>;
  handleEditorDirtyChange: (isDirty: boolean) => void;
  handleEditorImagePreviewChange: (isOpen: boolean) => void;
  handleSaveEditedNote: SaveSuccessHandler;
  jumpPreview: (edge: "start" | "end") => boolean;
  jumpToPreview: (position: number) => void;
  movePreview: (offset: number) => void;
  nextEditingNoteId: number | undefined;
  notes: DomainTypes.Note[];
  onAdd: (noteId: number) => void;
  onCancelEditor: () => void;
  onCopyError: (message: string) => void;
  onEdit: (noteId: number) => void;
  onEditorReady: () => void;
  onJumpEditor: (position: number) => void;
  onNavigateNext: () => void;
  onNavigatePrevious: () => void;
  onOpenPreview: (noteId: number, kind: string) => void;
  onThumbPreviewError: () => void;
  previousEditingNoteId: number | undefined;
  shortcutsDisabled: boolean;
  slideshowIndex: number;
  slideshowOpen: boolean;
  thumbPreview:
    | {
        left: number | undefined;
        noteId: number;
        top: number | undefined;
      }
    | undefined;
  totalNotesInEditorList: number;
}

export default NotesTableLayers;
