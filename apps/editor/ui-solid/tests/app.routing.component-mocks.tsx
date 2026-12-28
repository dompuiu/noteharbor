import type { JSX } from "@solidjs/web";

const CollectionScreenMock = function CollectionScreenMock(properties: {
    readonly mode: string;
  }): JSX.Element {
    return <div>{`Collection ${properties.mode} screen`}</div>;
  },
  resolveNoteId = function resolveNoteId(
    noteId: number | string | undefined,
  ): string {
    if (noteId === undefined) {
      return "new";
    }
    return String(noteId);
  },
  NoteEditFormMock = function NoteEditFormMock(properties: {
    readonly noteId?: number | string;
    readonly selectedCollectionId?: number;
  }): JSX.Element {
    return (
      <div
        data-note-id={resolveNoteId(properties.noteId)}
        data-selected-collection-id={String(properties.selectedCollectionId)}
      >
        Note editor screen
      </div>
    );
  },
  componentMocks = {
    collectionScreen: {
      default: CollectionScreenMock,
    },
    importScreen: {
      default: (): JSX.Element => <div>Import and export screen</div>,
    },
    noteEditForm: {
      default: NoteEditFormMock,
    },
  };

export default componentMocks;
