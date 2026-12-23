import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  type JSX,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import AllNotesScreen from "./components/all-notes-screen";
import type ApiTypes from "./types/api";
import CollectionScreen from "./components/collection-screen";
import ConnectionError from "./components/connection-error";
import type DomainTypes from "./types/domain";
import ImportScreen from "./components/import-screen";
import NoCollectionsPrompt from "./components/no-collections-prompt";
import NoteEditForm from "./components/note-edit-form";
import ShowcaseScreen from "./components/showcase-screen";
import Sidebar from "./components/sidebar";
import apiModule from "./lib/api";
import chooseLazy from "./lib/choose-lazy";
import collectionsModule from "./lib/collections";
import isDesktopRuntime from "./lib/app-mode";
import isEmptyLibrary from "./lib/library-state";
import lastVisitedRouteModule from "./lib/last-visited-route";
import menuBarModule from "./lib/menu-bar";
import routesModule from "./lib/routes";
import showcasesModule from "./lib/showcases";
import toastModule from "./components/toast";

interface NoteEditorDestinationProperties {
  readonly emptyLibrary: boolean;
  readonly selectedCollectionId: number | undefined;
}

interface CatalogPromptHeadingProperties {
  readonly body: string;
  readonly heading: string;
}

interface AppMainProperties {
  readonly children: LockedReactNode;
  readonly pageFocusRef: LockedReferenceObject<LockedHTMLSpanElement | null>;
}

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

// The note editor can't open onto a collection that doesn't exist, so an empty
// Library explains the two ways to get data instead of showing a dead form.
const {
    CATALOG_ROUTES,
    DEFAULT_DESTINATION,
    NEW_SHOWCASE_ID,
    SHOWCASE_ROUTES,
  } = routesModule,
  { CollectionsProvider, useCollections } = collectionsModule,
  { ShowcasesProvider, useShowcases } = showcasesModule,
  { LastVisitedRouteSync } = lastVisitedRouteModule,
  { ToastProvider } = toastModule,
  { attachMenuBarToggle } = menuBarModule,
  { getHealth } = apiModule,
  useShellConnection = function useShellConnection(): {
    checkingConnection: boolean;
    collections: readonly DomainTypes.Collection[];
    collectionsError: string;
    disconnectedReason: ApiTypes.ConnectionReason | undefined;
    handleRetry: () => Promise<void>;
    loadingCollections: boolean;
    loadingShowcases: boolean;
    pageFocusRef: RefObject<HTMLSpanElement | null>;
    showcases: readonly DomainTypes.Showcase[];
    showcasesError: string;
  } {
    const collectionsApi = useCollections(),
      {
        collections,
        collectionsError,
        collectionsErrorReason,
        connectionLostReason,
        loadingCollections,
        markDisconnected,
        refreshCollections,
      } = collectionsApi,
      showcasesApi = useShowcases(),
      { showcases, showcasesError, loadingShowcases } = showcasesApi,
      location = useLocation(),
      // The connection state is read from the collections load the provider already
      // Performs on mount, so no health probe sits in front of the first paint.
      // A failed manual retry can pin its own reason until the next successful load.
      [retryReason, setRetryReason] = useState<
        ApiTypes.ConnectionReason | undefined
      >(),
      [checkingConnection, setCheckingConnection] = useState(false),
      // The sidebar's Escape/Tab-out hands focus here, so it lands inside the page
      // Rather than on <body>. Inert and visually hidden; Tab skips past it.
      pageFocusReference = useRef<HTMLSpanElement | null>(null),
      // A pinned retry reason is the most recent check, so it wins over the reason
      // Recorded by the collections load; a connection failure reported after boot
      // Fills in when the load itself succeeded.
      loadReason = chooseLazy(
        collectionsError,
        () => collectionsErrorReason ?? "generic",
        (): undefined => {},
      ),
      disconnectedReason = retryReason ?? loadReason ?? connectionLostReason,
      // Route changes and regaining focus are the two cheap moments to ask
      // /api/health whether the server is still there; neither polls it. The ref
      // Lets the probe read the latest card without resubscribing the listener.
      disconnectedReference = useRef<ApiTypes.ConnectionReason | null>(
        disconnectedReason,
      ),
      retry = async function retry(): Promise<void> {
        const result = await getHealth();

        if (!result.connected) {
          setRetryReason(result.reason);
          return;
        }

        setRetryReason(undefined);
        await refreshCollections();
      };

    useLayoutEffect(() => {
      disconnectedReference.current = disconnectedReason;
    }, [disconnectedReason]);

    {
      const previousPathReference = useRef(location.pathname),
        probeConnection = useEffectEvent(async () => {
          const result = await getHealth();

          if (result.connected) {
            // Only a shell already showing a failure reloads: a healthy shell must
            // Not refetch, or every navigation would blank the table twice.
            if (disconnectedReference.current) {
              await refreshCollections();
            }
            return;
          }

          markDisconnected(result.reason);
        }),
        handleRetry = async function handleRetry(): Promise<void> {
          setCheckingConnection(true);

          try {
            await retry();
          } finally {
            setCheckingConnection(false);
          }
        };

      useEffect(() => {
        if (previousPathReference.current === location.pathname) {
          return;
        }

        previousPathReference.current = location.pathname;
        void probeConnection();
      }, [location.pathname]);

      useEffect(() => {
        const handleWindowFocus = function handleWindowFocus(): void {
          void probeConnection();
        };

        window.addEventListener("focus", handleWindowFocus);
        return (): void => {
          window.removeEventListener("focus", handleWindowFocus);
        };
      }, []);

      // A failed retry pins its reason; a collections load that later succeeds
      // Proves the connection is back, so drop the pin.
      if (
        retryReason !== undefined &&
        !collectionsError &&
        !loadingCollections
      ) {
        setRetryReason(undefined);
      }

      return {
        checkingConnection,
        collections,
        collectionsError,
        disconnectedReason,
        handleRetry,
        loadingCollections,
        loadingShowcases,
        pageFocusRef: pageFocusReference,
        showcases,
        showcasesError,
      };
    }
  },
  CatalogPromptHeading = function CatalogPromptHeading({
    body,
    heading,
  }: CatalogPromptHeadingProperties): JSX.Element {
    return (
      <div className="panel-heading">
        <div className="panel-heading-copy">
          <p className="eyebrow">Catalog</p>
          <h1>{heading}</h1>
          <p className="muted">{body}</p>
        </div>
      </div>
    );
  },
  EmptyCatalogPanel = function EmptyCatalogPanel({
    body,
    heading,
  }: CatalogPromptHeadingProperties): JSX.Element {
    return (
      <section className="screen-stack narrow-stack">
        <div className="panel">
          <CatalogPromptHeading body={body} heading={heading} />
          <NoCollectionsPrompt />
        </div>
      </section>
    );
  },
  AppMain = function AppMain({
    children,
    pageFocusRef,
  }: AppMainProperties): JSX.Element {
    return (
      <div className="app-main">
        <main>
          <span
            aria-hidden="true"
            className="page-focus-anchor"
            ref={(element: LockedHTMLElement | null): void => {
              Reflect.set(pageFocusRef, "current", element);
            }}
            tabIndex={-1}
          />
          {children}
        </main>
      </div>
    );
  },
  NoteEditorDestination = function NoteEditorDestination({
    emptyLibrary,
    selectedCollectionId,
  }: NoteEditorDestinationProperties): JSX.Element {
    const { id: noteId } = useParams<{ id: string }>();

    if (emptyLibrary) {
      return (
        <EmptyCatalogPanel
          body="Notes live inside collections, and there are none yet."
          heading="Notes"
        />
      );
    }

    return (
      <NoteEditForm
        noteId={noteId}
        selectedCollectionId={selectedCollectionId}
      />
    );
  },
  // The collections home has no canvas of its own: it resolves to the first
  // Collection in sidebar order, or to the empty-library prompt when there is
  // Nothing to show yet. This is also where `/`, unknown paths, and the
  // Retired `/catalog/banknotes` address land.
  CollectionHomeRedirect = function CollectionHomeRedirect(): JSX.Element {
    const { collections, loadingCollections } = useCollections();

    if (loadingCollections) {
      return (
        <section className="screen-stack narrow-stack">
          <div className="panel">
            <p className="muted">Loading collections…</p>
          </div>
        </section>
      );
    }

    {
      const target = collections.at(0) ?? undefined;

      if (!target) {
        return (
          <EmptyCatalogPanel
            body="Organize banknotes into collections, then add notes to each one."
            heading="Collections"
          />
        );
      }

      return <Navigate replace to={CATALOG_ROUTES.collection(target.id)} />;
    }
  },
  // A bare `/portfolio/showcases/:id` URL (the pre-`view`-segment shape, and any
  // Hand-typed mode-less link) lands on the showcase view with the query kept, so
  // A `?node=` deep link still drills.
  LegacyShowcaseRedirect = function LegacyShowcaseRedirect(): JSX.Element {
    const { id = "" } = useParams(),
      location = useLocation();
    return (
      <Navigate
        replace
        to={{ pathname: SHOWCASE_ROUTES.showcase(id), search: location.search }}
      />
    );
  },
  // The retired `/edit` segment lands on the same always-editable view. A
  // `new` draft URL has no server row to show; it returns to the Showcases hub.
  ShowcaseEditRedirect = function ShowcaseEditRedirect(): JSX.Element {
    const { id = "" } = useParams(),
      location = useLocation();
    let pathnameValue = SHOWCASE_ROUTES.showcase(id);
    if (id === NEW_SHOWCASE_ID) {
      pathnameValue = SHOWCASE_ROUTES.showcases;
    }
    return (
      <Navigate
        replace
        to={{
          pathname: pathnameValue,
          search: location.search,
        }}
      />
    );
  },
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
  },
  ShellContent = function ShellContent(): JSX.Element {
    const {
        checkingConnection,
        collections,
        collectionsError,
        disconnectedReason,
        handleRetry,
        loadingCollections,
        loadingShowcases,
        pageFocusRef,
        showcases,
        showcasesError,
      } = useShellConnection(),
      showEmptyLibrary = isEmptyLibrary({
        collections,
        collectionsError,
        loadingCollections,
      }),
      // The standalone note editor URL names no collection, so scope it to the
      // First collection in sidebar order — the same destination the home
      // Resolves to.
      noteEditorCollection =
        (collections[0] as DomainTypes.Collection | undefined) ?? undefined,
      content = resolveShellContent({
        checkingConnection,
        collections,
        collectionsError,
        disconnectedReason,
        handleRetry,
        loadingCollections,
        loadingShowcases,
        noteEditorCollection,
        showEmptyLibrary,
        showcases,
        showcasesError,
      });

    return (
      <ToastProvider>
        <div className="app-shell">
          <LastVisitedRouteSync />
          <Sidebar pageFocusRef={pageFocusRef} />
          <AppMain pageFocusRef={pageFocusRef}>{content}</AppMain>
        </div>
      </ToastProvider>
    );
  },
  Shell = function Shell(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  App = function App(): JSX.Element {
    // Desktop auto-hide menu bar parity: the shell starts the native menu
    // Hidden on Windows/Linux, and solitary Alt presses toggle it back.
    useEffect((): undefined | (() => void) => {
      if (!isDesktopRuntime) {
        return undefined;
      }
      return attachMenuBarToggle(globalThis);
    }, []);

    // In the desktop WebView Alt+Left/Right would move through the page
    // History (previous/next screen). Claim it so Alt+arrows never leave the
    // Current screen; the Note editor reuses it for previous/next note.
    useEffect((): undefined | (() => void) => {
      if (!isDesktopRuntime) {
        return undefined;
      }

      const blockHistoryKeys = function blockHistoryKeys(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (
          event.altKey &&
          (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ) {
          event.preventDefault();
        }
      };

      addEventListener("keydown", blockHistoryKeys);

      return (): void => {
        removeEventListener("keydown", blockHistoryKeys);
      };
    }, []);

    return (
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    );
  },
  appModule = {
    App,
    ShellContent,
  };

export default appModule;
