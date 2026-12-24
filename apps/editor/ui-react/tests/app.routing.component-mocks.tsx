import type { JSX } from "react";

const CollectionScreenMock = function CollectionScreenMock({
    mode,
  }: {
    readonly mode: string;
  }): JSX.Element {
    return <div>{`Collection ${mode} screen`}</div>;
  },
  resolveNoteId = function resolveNoteId(noteId: number | undefined): string {
    if (noteId === undefined) {
      return "new";
    }
    return String(noteId);
  },
  NoteEditFormMock = function NoteEditFormMock({
    noteId,
    selectedCollectionId,
  }: {
    readonly noteId?: number;
    readonly selectedCollectionId?: number;
  }): JSX.Element {
    return (
      <div
        data-note-id={resolveNoteId(noteId)}
        data-selected-collection-id={String(selectedCollectionId)}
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
