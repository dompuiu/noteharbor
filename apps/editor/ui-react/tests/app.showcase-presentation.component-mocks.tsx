import type { JSX } from "react";

interface NoteEditFormProperties {
  readonly noteId?: number;
  readonly selectedCollectionId?: number;
  readonly onCancel?: () => void;
  readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
}

const noteEditorActions = function noteEditorActions(
    onCancel: (() => void) | undefined,
    onSaveSuccess: ((...arguments_: readonly unknown[]) => void) | undefined,
  ): JSX.Element {
    return (
      <>
        <button type="button" onClick={onCancel}>
          Close
        </button>
        <button
          type="button"
          onClick={() => onSaveSuccess?.({ intent: "return", note: {} })}
        >
          Save and return
        </button>
      </>
    );
  },
  componentMocks = {
    collectionScreen: {
      default: (): JSX.Element => <div>Collection screen</div>,
    },
    importScreen: {
      default: (): JSX.Element => <div>Import and export screen</div>,
    },
    noteEditForm: {
      default: ({
        noteId,
        selectedCollectionId,
        onCancel,
        onSaveSuccess,
      }: NoteEditFormProperties): JSX.Element => {
        const returnValue = (
          <div data-collection-id={selectedCollectionId} data-note-id={noteId}>
            Note editor screen
            {noteEditorActions(onCancel, onSaveSuccess)}
          </div>
        );
        return returnValue;
      },
    },
    notesTable: {
      default: (): JSX.Element => <div>Banknotes screen</div>,
    },
  };

export default componentMocks;
