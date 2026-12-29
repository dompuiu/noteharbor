import type { JSX } from "@solidjs/web";

const componentMocks = {
  collectionScreen: {
    default: (): JSX.Element => <div>Collection screen</div>,
  },
  importScreen: {
    default: (): JSX.Element => <div>Import and export screen</div>,
  },
  noteEditForm: {
    default: (): JSX.Element => <div>Note editor screen</div>,
  },
  notesTable: {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  },
};

export default componentMocks;
