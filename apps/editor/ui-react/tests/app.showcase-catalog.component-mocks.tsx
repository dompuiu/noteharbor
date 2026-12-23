import type { JSX } from "react";

const componentMocks = {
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
      showCounter,
    }: {
      readonly noteId: number;
      readonly selectedCollectionId: number | undefined;
      readonly showCounter: boolean;
    }): JSX.Element => {
      const returnValue = (
        <div
          data-collection-id={selectedCollectionId}
          data-note-id={noteId}
          data-show-counter={showCounter}
        >
          Note editor screen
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
