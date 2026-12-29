/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The app showcase-catalog component-mocks suite mirrors the React scenarios and shares their fixtures and assertions. */
import type { JSX } from "@solidjs/web";

const componentMocks = {
  collectionScreen: {
    default: (): JSX.Element => <div>Collection screen</div>,
  },
  importScreen: {
    default: (): JSX.Element => <div>Import and export screen</div>,
  },
  noteEditForm: {
    default: (properties: {
      readonly noteId: number;
      readonly selectedCollectionId: number | undefined;
      readonly showCounter: boolean;
    }): JSX.Element => (
      <div
        data-collection-id={properties.selectedCollectionId}
        data-note-id={properties.noteId}
        data-show-counter={String(properties.showCounter)}
      >
        Note editor screen
      </div>
    ),
  },
  notesTable: {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  },
};

export default componentMocks;
