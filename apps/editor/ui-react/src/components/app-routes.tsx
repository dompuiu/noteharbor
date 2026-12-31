"use no memo";

import { type JSX, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import type ApiTypes from "../types/api";
import ConnectionError from "./connection-error";
import type DomainTypes from "../types/domain";
import ShowcasePerformanceBoundary from "./showcase-performance-boundary";
import type UiTypes from "../types/ui";
import appRouteDestinationsModule from "./app-route-destinations";
import routeScreensModule from "./app-route-screens";
import routesModule from "../lib/routes";
import sidebarIconModule from "./sidebar-icon";

interface ShellContentOptions {
  readonly checkingConnection: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly disconnectedReason: ApiTypes.ConnectionReason | undefined;
  readonly handleRetry: () => Promise<void>;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly noteEditorCollection: DomainTypes.Collection | undefined;
  readonly preferencesReady?: UiTypes.PreferencesReady;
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
  { AllNotesScreen, CollectionScreen, ImportScreen, ShowcaseScreen } =
    routeScreensModule,
  { ItemIcon } = sidebarIconModule,
  LoadingMark = function LoadingMark(): JSX.Element {
    return (
      <span aria-hidden="true" className="loading-mark">
        <ItemIcon elementClass="loading-mark-icon" icon="banknote" />
      </span>
    );
  },
  LoadingBrand = function LoadingBrand(): JSX.Element {
    return (
      <div className="loading-brand">
        <LoadingMark />
        <span className="loading-wordmark">Note Harbor</span>
      </div>
    );
  },
  LoadingMeter = function LoadingMeter(): JSX.Element {
    return (
      <span aria-hidden="true" className="loading-meter">
        <span className="loading-meter-bar" />
      </span>
    );
  },
  LoadingScreenBody = function LoadingScreenBody(): JSX.Element {
    return (
      <div className="loading-screen-body">
        <LoadingBrand />
        <h1 className="loading-title">Opening your archive</h1>
        <p aria-live="polite" className="loading-detail" role="status">
          Loading…
        </p>
        <LoadingMeter />
      </div>
    );
  },
  RouteFallback = function RouteFallback(): JSX.Element {
    return (
      <section className="screen-stack narrow-stack">
        <div className="panel loading-screen">
          <LoadingScreenBody />
        </div>
      </section>
    );
  },
  routeFallback = <RouteFallback />,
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
  useIsPreferencesHydrated = function useIsPreferencesHydrated(
    preferencesReady: UiTypes.PreferencesReady,
  ): boolean {
    const [isHydrated, setIsHydrated] = useState(false);
    useEffect(() => {
      let isCurrent = true;
      const markHydrated = function markHydrated(): void {
        if (isCurrent) {
          setIsHydrated(true);
        }
      };
      void preferencesReady.then(markHydrated).catch(markHydrated);
      return (): void => {
        isCurrent = false;
      };
    }, [preferencesReady]);
    return isHydrated;
  },
  HydratedTableRoute = function HydratedTableRoute({
    children,
    preferencesReady,
  }: {
    readonly children: LockedReactElement;
    readonly preferencesReady: UiTypes.PreferencesReady;
  }): JSX.Element {
    const isHydrated = useIsPreferencesHydrated(preferencesReady);
    if (!isHydrated) {
      return routeFallback;
    }
    return children;
  },
  hydratedTableRoute = function hydratedTableRoute(
    element: LockedReactElement,
    options: ShellContentOptions,
  ): JSX.Element {
    if (!options.preferencesReady) {
      return element;
    }
    return (
      <HydratedTableRoute preferencesReady={options.preferencesReady}>
        {element}
      </HydratedTableRoute>
    );
  },
  collectionScreenRoute = function collectionScreenRoute(
    mode: "edit" | "view",
    options: ShellContentOptions,
  ): JSX.Element {
    let path = CATALOG_ROUTES.collection(":id");
    if (mode === "edit") {
      path = CATALOG_ROUTES.collectionEdit(":id");
    }

    return (
      <Route
        element={hydratedTableRoute(
          <CollectionScreen key={`collection-${mode}`} mode={mode} />,
          options,
        )}
        path={path}
      />
    );
  },
  catalogCollectionRoutes = function catalogCollectionRoutes(
    options: ShellContentOptions,
  ): JSX.Element {
    return (
      <>
        <Route
          element={hydratedTableRoute(<AllNotesScreen />, options)}
          path={CATALOG_ROUTES.allNotes}
        />
        {collectionScreenRoute("view", options)}
        {collectionScreenRoute("edit", options)}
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
  ShellRoutes = function ShellRoutes({
    options,
  }: {
    readonly options: ShellContentOptions;
  }): JSX.Element {
    return (
      <Routes>
        {catalogCollectionRoutes(options)}
        {catalogRetiredRoute()}
        {catalogImportRoute(options)}
        {catalogNoteEditorRoute(options)}
        {showcaseRoutes()}
        {catalogWildcardRoute()}
      </Routes>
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
        <ShellRoutes options={options} />
      </Suspense>
    );
  };

export default resolveShellContent;
