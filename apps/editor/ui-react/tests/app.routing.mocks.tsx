import type { JSX } from "react";
import { vi } from "vitest";

const apiMock = {
    default: {
      createCatalogEntry: vi.fn(),
      createCategory: vi.fn(),
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      createShowcaseNode: vi.fn(),
      deleteCategory: vi.fn(),
      deleteCollection: vi.fn(),
      deleteNode: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
    },
  },
  collectionScreenMock = {
    default: ({ mode }: { readonly mode: string }): JSX.Element => {
      const returnValue = <div>{`Collection ${mode} screen`}</div>;
      return returnValue;
    },
  },
  importScreenMock = {
    default: (): JSX.Element => <div>Import and export screen</div>,
  },
  noteIdLabel = function noteIdLabel(noteId: number | undefined): string {
    if (noteId === undefined) {
      return "new";
    }
    return String(noteId);
  },
  noteEditFormComponent = function noteEditFormComponent({
    noteId,
    selectedCollectionId,
  }: {
    readonly noteId?: number;
    readonly selectedCollectionId?: number;
  }): JSX.Element {
    return (
      <div
        data-note-id={noteIdLabel(noteId)}
        data-selected-collection-id={String(selectedCollectionId)}
      >
        Note editor screen
      </div>
    );
  },
  noteEditFormMock = {
    default: noteEditFormComponent,
  },
  routingMocks = {
    apiMock,
    collectionScreenMock,
    importScreenMock,
    noteEditFormMock,
  };

export default routingMocks;
