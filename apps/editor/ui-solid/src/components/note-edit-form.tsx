import type { JSX } from "@solidjs/web";

interface NoteEditFormProperties {
  readonly cancelLabel?: string;
  readonly noteId?: number | string;
  readonly onCancel?: () => void;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly onImagePreviewChange?: (isOpen: boolean) => void;
  readonly onSaveSuccess?: (result: { readonly intent: string }) => void;
  readonly overlay?: boolean;
  readonly selectedCollectionId?: number;
  readonly shortcutsDisabled?: boolean;
  readonly showCounter?: boolean;
}

const resolveNoteId = function resolveNoteId(
    noteId: number | string | undefined,
  ): string {
    if (noteId === undefined) {
      return "new";
    }
    return String(noteId);
  },
  NoteEditForm = function NoteEditForm(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    return (
      <div
        data-note-id={resolveNoteId(properties.noteId)}
        data-selected-collection-id={String(properties.selectedCollectionId)}
      >
        Note editor screen
      </div>
    );
  };

export default NoteEditForm;
