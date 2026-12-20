import type { Collection, Note } from "../types/domain";
import NoteEditForm from "./note-edit-form";
import type { RefObject } from "react";

interface NoteEditorOverlayProps {
  collectionId: number | undefined;
  currentNotePosition: number | undefined;
  editorOverlayRef: RefObject<HTMLElement | null>;
  initialPositionMode: "after" | "before" | "end";
  initialPositionReferenceId: number | undefined;
  nextNoteId: number | undefined;
  noteId: number | undefined;
  onAddBefore: () => void;
  onCancel: () => void;
  onDelete: () => void | Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  onImagePreviewChange: (open: boolean) => void;
  onJumpToPosition: (position: number) => void;
  onNavigateNext: () => void;
  onNavigatePrevious: () => void;
  onReady: () => void;
  onSaveSuccess: (
    updatedNote: Note,
    reorderedNotes: Note[] | undefined,
    movedToCollection: Collection | undefined,
    intent?: "return" | "stay",
    toastMessage?: string,
  ) => void;
  previousNoteId: number | undefined;
  shortcutsDisabled: boolean;
  totalNotesInView: number;
}

// The Note editor as a modal overlay over the table or the slideshow. The
// Screen owns the navigation and the save; the overlay only mounts the form
// In the frame every Editor overlay uses.
const NoteEditorOverlay = function NoteEditorOverlay({
  collectionId,
  currentNotePosition,
  editorOverlayRef,
  initialPositionMode,
  initialPositionReferenceId,
  nextNoteId,
  noteId,
  onAddBefore,
  onCancel,
  onDelete,
  onDirtyChange,
  onImagePreviewChange,
  onJumpToPosition,
  onNavigateNext,
  onNavigatePrevious,
  onReady,
  onSaveSuccess,
  previousNoteId,
  shortcutsDisabled,
  totalNotesInView,
}: NoteEditorOverlayProps) {
  return (
    <section className="edit-note-overlay" ref={editorOverlayRef}>
      <div className="edit-note-overlay-frame">
        <NoteEditForm
          selectedCollectionId={collectionId}
          cancelLabel="Close"
          currentNotePosition={currentNotePosition}
          initialPositionMode={initialPositionMode}
          initialPositionReferenceId={initialPositionReferenceId}
          nextNoteId={nextNoteId}
          noteId={noteId}
          onAddBefore={onAddBefore}
          onCancel={onCancel}
          onDelete={onDelete}
          onDirtyChange={onDirtyChange}
          onImagePreviewChange={onImagePreviewChange}
          onJumpToPosition={onJumpToPosition}
          onNavigateNext={onNavigateNext}
          onNavigatePrevious={onNavigatePrevious}
          onReady={onReady}
          onSaveSuccess={onSaveSuccess}
          overlay
          previousNoteId={previousNoteId}
          shortcutsDisabled={shortcutsDisabled}
          totalNotesInView={totalNotesInView}
        />
      </div>
    </section>
  );
};

export default NoteEditorOverlay;
