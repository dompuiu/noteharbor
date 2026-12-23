import { Navigate, Route, Routes } from "react-router-dom";
import AllNotesScreen from "./all-notes-screen";
import type ApiTypes from "../types/api";
import CollectionScreen from "./collection-screen";
import ConnectionError from "./connection-error";
import type DomainTypes from "../types/domain";
import ImportScreen from "./import-screen";
import type { JSX } from "react";
import ShowcaseScreen from "./showcase-screen";
import appRouteDestinationsModule from "./app-route-destinations";
import routesModule from "../lib/routes";

interface ShellContentOptions {
  readonly checkingConnection: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly disconnectedReason: ApiTypes.ConnectionReason | undefined;
  readonly handleRetry: () => Promise<void>;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly noteEditorCollection: DomainTypes.Collection | undefined;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly showcasesError: string;
  readonly showEmptyLibrary: boolean;
}

const { CATALOG_ROUTES, DEFAULT_DESTINATION, SHOWCASE_ROUTES } = routesModule,
  {
    CollectionHomeRedirect,
    LegacyShowcaseRedirect,
    NoteEditorDestination,
    ShowcaseEditRedirect,
  } = appRouteDestinationsModule,
  resolveShellContent = function resolveShellContent(
    options: ShellContentOptions,
  ): JSX.Element {
    const {
      checkingConnection,
      collections,
      collectionsError,
      disconnectedReason,
      handleRetry,
      loadingCollections,
      loadingShowcases,
      noteEditorCollection,
      showcases,
      showcasesError,
      showEmptyLibrary,
    } = options;

    if (disconnectedReason) {
      return (
        <ConnectionError
          checking={checkingConnection}
          onRetry={() => {
            void handleRetry();
          }}
          reason={disconnectedReason}
        />
      );
    }

    return (
      <Routes>
        <Route element={<AllNotesScreen />} path={CATALOG_ROUTES.allNotes} />
        <Route
          element={<CollectionScreen key="collection-view" mode="view" />}
          path={CATALOG_ROUTES.collection(":id")}
        />
        <Route
          element={<CollectionScreen key="collection-edit" mode="edit" />}
          path={CATALOG_ROUTES.collectionEdit(":id")}
        />
        <Route
          element={<CollectionHomeRedirect />}
          path={CATALOG_ROUTES.collections}
        />
        {/* Retired with the sidebar collections: old bookmarks land on
            the collections home, which resolves to the first collection. */}
        <Route
          element={<Navigate replace to={DEFAULT_DESTINATION} />}
          path="/catalog/banknotes"
        />
        <Route
          element={
            <ImportScreen
              collections={collections}
              collectionsError={collectionsError}
              loadingCollections={loadingCollections}
              showcases={showcases}
              showcasesError={showcasesError}
              loadingShowcases={loadingShowcases}
            />
          }
          path={CATALOG_ROUTES.importExport}
        />
        <Route
          element={
            <NoteEditorDestination
              emptyLibrary={showEmptyLibrary}
              selectedCollectionId={noteEditorCollection?.id ?? undefined}
            />
          }
          path={CATALOG_ROUTES.noteEdit(":id")}
        />
        <Route
          element={<ShowcaseScreen />}
          path={SHOWCASE_ROUTES.showcase(":id")}
        />
        <Route
          element={<ShowcaseEditRedirect />}
          path={SHOWCASE_ROUTES.showcaseEdit(":id")}
        />
        <Route
          element={<LegacyShowcaseRedirect />}
          path="/portfolio/showcases/:id"
        />
        <Route
          element={<Navigate replace to={DEFAULT_DESTINATION} />}
          path="*"
        />
      </Routes>
    );
  };

export default resolveShellContent;
