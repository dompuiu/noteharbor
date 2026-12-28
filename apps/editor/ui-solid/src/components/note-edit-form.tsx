import type { JSX } from "@solidjs/web";

interface NoteEditFormProperties {
  readonly noteId?: number | string;
  readonly selectedCollectionId?: number;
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
