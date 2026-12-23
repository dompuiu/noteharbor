import type { JSX } from "react";
import NoteEditForm from "./note-edit-form";
import type { SaveSuccessHandler } from "../lib/note-form";

interface NoteEditorOverlayProperties {
  readonly collectionId: number | undefined;
  readonly currentNotePosition: number | undefined;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly initialPositionMode: "after" | "before" | "end";
  readonly initialPositionReferenceId: number | undefined;
  readonly nextNoteId: number | undefined;
  readonly noteId: number | undefined;
  readonly onAddBefore: () => void;
  readonly onCancel: () => void;
  readonly onDelete: () => void | Promise<void>;
  readonly onDirtyChange: (isDirty: boolean) => void;
  readonly onImagePreviewChange: (isOpen: boolean) => void;
  readonly onJumpToPosition: (position: number) => void;
  readonly onNavigateNext: () => void;
  readonly onNavigatePrevious: () => void;
  readonly onReady: () => void;
  readonly onSaveSuccess: SaveSuccessHandler;
  readonly previousNoteId: number | undefined;
  readonly shortcutsDisabled: boolean;
  readonly totalNotesInView: number;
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
}: NoteEditorOverlayProperties): JSX.Element {
  return (
    <section
      className="edit-note-overlay"
      ref={(element: LockedHTMLElement | null): void => {
        Reflect.set(editorOverlayRef, "current", element);
      }}
    >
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
          onDelete={() => {
            void onDelete();
          }}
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
