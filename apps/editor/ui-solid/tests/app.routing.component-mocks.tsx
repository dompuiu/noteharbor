/* oxlint-disable eslint/max-lines-per-function, unicorn-js/consistent-arrow-return-style -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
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
  ShowcaseScreenMock = function ShowcaseScreenMock(): JSX.Element {
    return <div>Showcase screen</div>;
  },
  componentMocks = {
    collectionScreen: {
      default: CollectionScreenMock,
    },
    importScreen: {
      default: (properties: {
        readonly collections?: readonly unknown[];
        readonly collectionsError?: string;
        readonly loadingCollections?: boolean;
        readonly loadingShowcases?: boolean;
        readonly showcases?: readonly unknown[];
        readonly showcasesError?: string;
      }): JSX.Element => (
        <div
          data-collections={String(properties.collections?.length ?? 0)}
          data-collections-error={properties.collectionsError ?? ""}
          data-loading-collections={String(
            properties.loadingCollections ?? false,
          )}
          data-loading-showcases={String(properties.loadingShowcases ?? false)}
          data-showcases={String(properties.showcases?.length ?? 0)}
          data-showcases-error={properties.showcasesError ?? ""}
        >
          Import and export screen
        </div>
      ),
    },
    noteEditForm: {
      default: NoteEditFormMock,
    },
    showcaseScreen: {
      default: ShowcaseScreenMock,
    },
  };

export default componentMocks;
