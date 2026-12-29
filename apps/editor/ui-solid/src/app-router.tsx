import {
  type RouterHistory,
  createRouter,
  defineRoutes,
} from "@solidjs/router";
import HydratedTableRoute from "./components/hydrated-table-route";
import type { JSX } from "@solidjs/web";
import { Loading } from "solid-js";
import RouteFallback from "./components/route-fallback";
import ShowcasePerformanceBoundary from "./components/showcase-performance-boundary";
import preferencesModule from "./lib/preferences";
import routeDestinationsModule from "./components/app-route-destinations";
import routeScreensModule from "./components/app-route-screens";
import routesModule from "./lib/routes";

const { CATALOG_ROUTES, SHOWCASE_ROUTES } = routesModule,
  {
    CollectionHomeRedirect,
    DefaultRedirect,
    ImportScreenRoute,
    LegacyShowcaseRedirect,
    NoteEditorDestination,
    ShowcaseEditRedirect,
  } = routeDestinationsModule,
  { AllNotesScreen, CollectionScreen, ShowcaseScreen } = routeScreensModule,
  { usePreferencesReady } = preferencesModule,
  AllNotesRoute = function AllNotesRoute(): JSX.Element {
    const preferencesReady = usePreferencesReady();
    return (
      <HydratedTableRoute preferencesReady={preferencesReady}>
        <AllNotesScreen />
      </HydratedTableRoute>
    );
  },
  CollectionViewRoute = function CollectionViewRoute(): JSX.Element {
    const preferencesReady = usePreferencesReady();
    return (
      <HydratedTableRoute preferencesReady={preferencesReady}>
        <CollectionScreen mode="view" />
      </HydratedTableRoute>
    );
  },
  CollectionEditRoute = function CollectionEditRoute(): JSX.Element {
    const preferencesReady = usePreferencesReady();
    return (
      <HydratedTableRoute preferencesReady={preferencesReady}>
        <CollectionScreen mode="edit" />
      </HydratedTableRoute>
    );
  },
  ShowcaseRoute = function ShowcaseRoute(): JSX.Element {
    return (
      <ShowcasePerformanceBoundary>
        <Loading fallback={<RouteFallback />}>
          <ShowcaseScreen />
        </Loading>
      </ShowcasePerformanceBoundary>
    );
  },
  appRoutes = defineRoutes([
    { component: AllNotesRoute, path: CATALOG_ROUTES.allNotes },
    { component: CollectionViewRoute, path: CATALOG_ROUTES.collection(":id") },
    {
      component: CollectionEditRoute,
      path: CATALOG_ROUTES.collectionEdit(":id"),
    },
    { component: CollectionHomeRedirect, path: CATALOG_ROUTES.collections },
    { component: DefaultRedirect, path: "/catalog/banknotes" },
    { component: ImportScreenRoute, path: CATALOG_ROUTES.importExport },
    { component: NoteEditorDestination, path: CATALOG_ROUTES.noteEdit(":id") },
    { component: ShowcaseRoute, path: SHOWCASE_ROUTES.showcase(":id") },
    {
      component: ShowcaseEditRedirect,
      path: SHOWCASE_ROUTES.showcaseEdit(":id"),
    },
    { component: LegacyShowcaseRedirect, path: "/portfolio/showcases/:id" },
    { component: DefaultRedirect, path: "*" },
  ]),
  createAppRouter = function createAppRouter(
    // eslint-disable-next-line typescript/prefer-readonly-parameter-types -- RouterHistory is an external router contract.
    history?: Readonly<RouterHistory>,
  ): ReturnType<typeof createRouter> {
    return createRouter({
      history,
      routes: appRoutes,
      scrollRestoration: false,
    });
  },
  appRouterModule = {
    createAppRouter,
  };

export default appRouterModule;
