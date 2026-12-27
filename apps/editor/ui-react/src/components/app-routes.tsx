"use no memo";

import { type JSX, Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import type AllNotesScreenDefault from "./all-notes-screen";
import type ApiTypes from "../types/api";
import type CollectionScreenDefault from "./collection-screen";
import ConnectionError from "./connection-error";
import type DomainTypes from "../types/domain";
import type ImportScreenDefault from "./import-screen";
import ShowcasePerformanceBoundary from "./showcase-performance-boundary";
import type ShowcaseScreenDefault from "./showcase-screen";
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
  loadAllNotesScreen = async function loadAllNotesScreen(): Promise<{
    default: typeof AllNotesScreenDefault;
  }> {
    return import("./all-notes-screen");
  },
  loadCollectionScreen = async function loadCollectionScreen(): Promise<{
    default: typeof CollectionScreenDefault;
  }> {
    return import("./collection-screen");
  },
  loadImportScreen = async function loadImportScreen(): Promise<{
    default: typeof ImportScreenDefault;
  }> {
    return import("./import-screen");
  },
  loadShowcaseScreen = async function loadShowcaseScreen(): Promise<{
    default: typeof ShowcaseScreenDefault;
  }> {
    return import("./showcase-screen");
  },
  AllNotesScreen = lazy(loadAllNotesScreen),
  CollectionScreen = lazy(loadCollectionScreen),
  ImportScreen = lazy(loadImportScreen),
  ShowcaseScreen = lazy(loadShowcaseScreen),
  routeFallback = (
    <section className="screen-stack narrow-stack">
      <div className="panel">
        <p className="muted">Loading…</p>
      </div>
    </section>
  ),
  DisconnectedContent = function DisconnectedContent({
    options,
  }: {
    readonly options: ShellContentOptions;
  }): JSX.Element | undefined {
    if (!options.disconnectedReason) {
      return undefined;
    }
    return (
      <ConnectionError
        checking={options.checkingConnection}
        onRetry={() => {
          void options.handleRetry();
        }}
        reason={options.disconnectedReason}
      />
    );
  },
  catalogCollectionRoutes = function catalogCollectionRoutes(): JSX.Element {
    return (
      <>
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
      </>
    );
  },
  catalogRetiredRoute = function catalogRetiredRoute(): JSX.Element {
    return (
      <Route
        element={<Navigate replace to={DEFAULT_DESTINATION} />}
        path="/catalog/banknotes"
      />
    );
  },
  CatalogImportScreen = function CatalogImportScreen({
    options,
  }: {
    readonly options: ShellContentOptions;
  }): JSX.Element {
    return (
      <ImportScreen
        collections={options.collections}
        collectionsError={options.collectionsError}
        loadingCollections={options.loadingCollections}
        loadingShowcases={options.loadingShowcases}
        showcases={options.showcases}
        showcasesError={options.showcasesError}
      />
    );
  },
  catalogImportRoute = function catalogImportRoute(
    options: ShellContentOptions,
  ): JSX.Element {
    return (
      <Route
        element={<CatalogImportScreen options={options} />}
        path={CATALOG_ROUTES.importExport}
      />
    );
  },
  catalogNoteEditorRoute = function catalogNoteEditorRoute(
    options: ShellContentOptions,
  ): JSX.Element {
    return (
      <Route
        element={
          <NoteEditorDestination
            emptyLibrary={options.showEmptyLibrary}
            selectedCollectionId={options.noteEditorCollection?.id ?? undefined}
          />
        }
        path={CATALOG_ROUTES.noteEdit(":id")}
      />
    );
  },
  ShowcaseRoute = function ShowcaseRoute(): JSX.Element {
    return (
      <ShowcasePerformanceBoundary>
        <ShowcaseScreen />
      </ShowcasePerformanceBoundary>
    );
  },
  showcaseRoutes = function showcaseRoutes(): JSX.Element {
    return (
      <>
        <Route
          element={<ShowcaseRoute />}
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
      </>
    );
  },
  catalogWildcardRoute = function catalogWildcardRoute(): JSX.Element {
    return (
      <Route element={<Navigate replace to={DEFAULT_DESTINATION} />} path="*" />
    );
  },
  resolveShellContent = function resolveShellContent(
    options: ShellContentOptions,
  ): JSX.Element {
    if (options.disconnectedReason) {
      return <DisconnectedContent options={options} />;
    }
    return (
      <Suspense fallback={routeFallback}>
        <Routes>
          {catalogCollectionRoutes()}
          {catalogRetiredRoute()}
          {catalogImportRoute(options)}
          {catalogNoteEditorRoute(options)}
          {showcaseRoutes()}
          {catalogWildcardRoute()}
        </Routes>
      </Suspense>
    );
  };

export default resolveShellContent;
