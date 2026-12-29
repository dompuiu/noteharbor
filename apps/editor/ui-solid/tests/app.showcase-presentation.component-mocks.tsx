/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The app showcase-presentation component-mocks suite mirrors the React scenarios and shares their fixtures and assertions. */
import type { JSX } from "@solidjs/web";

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
      default: (properties: NoteEditFormProperties): JSX.Element => (
        <div
          data-collection-id={properties.selectedCollectionId}
          data-note-id={properties.noteId}
        >
          Note editor screen
          {noteEditorActions(properties.onCancel, properties.onSaveSuccess)}
        </div>
      ),
    },
    notesTable: {
      default: (): JSX.Element => <div>Banknotes screen</div>,
    },
  };

export default componentMocks;
