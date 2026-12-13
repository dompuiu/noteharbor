import type { RefObject } from "react";
import { NoteEditForm } from "./NoteEditForm";
import type { Collection, Note } from "../types/domain";

interface NoteEditorOverlayProps {
  collectionId: number | null;
  currentNotePosition: number | null;
  editorOverlayRef: RefObject<HTMLElement | null>;
  initialPositionMode: "after" | "before" | "end";
  initialPositionReferenceId: number | null;
  nextNoteId: number | null;
  noteId: number | null;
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
    reorderedNotes: Note[] | null,
    movedToCollection: Collection | null | undefined,
    intent?: "return" | "stay",
    toastMessage?: string | null,
  ) => void;
  previousNoteId: number | null;
  shortcutsDisabled: boolean;
  totalNotesInView: number;
}

// The Note editor as a modal overlay over the table or the slideshow. The
// screen owns the navigation and the save; the overlay only mounts the form
// in the frame every Editor overlay uses.
export function NoteEditorOverlay({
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
}
