import type { JSX } from "@solidjs/web";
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
  CollectionScreenMock = function CollectionScreenMock(properties: {
    readonly mode: string;
  }): JSX.Element {
    return <div>{`Collection ${properties.mode} screen`}</div>;
  },
  ImportScreenMock = function ImportScreenMock(): JSX.Element {
    return <div>Import and export screen</div>;
  },
  noteIdLabel = function noteIdLabel(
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
        data-note-id={noteIdLabel(properties.noteId)}
        data-selected-collection-id={String(properties.selectedCollectionId)}
      >
        Note editor screen
      </div>
    );
  },
  collectionScreenMock = {
    default: CollectionScreenMock,
  },
  importScreenMock = {
    default: ImportScreenMock,
  },
  noteEditFormMock = {
    default: NoteEditFormMock,
  },
  routingMocks = {
    apiMock,
    collectionScreenMock,
    importScreenMock,
    noteEditFormMock,
  };

export default routingMocks;
