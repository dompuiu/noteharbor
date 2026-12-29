import { Match, Show, Switch, createEffect, createMemo } from "solid-js";
import { useLocation, useNavigate, useParams } from "@solidjs/router";
import EmptyCatalogPanel from "./app-empty-catalog";
import type { JSX } from "@solidjs/web";
import collectionsModule from "../lib/collections";
import isEmptyLibrary from "../lib/library-state";
import routeScreensModule from "./app-route-screens";
import routesModule from "../lib/routes";
import showcasesModule from "../lib/showcases";

interface RedirectProperties {
  readonly to: string;
}

const {
    CATALOG_ROUTES,
    DEFAULT_DESTINATION,
    NEW_SHOWCASE_ID,
    SHOWCASE_ROUTES,
  } = routesModule,
  { useCollections } = collectionsModule,
  { useShowcases } = showcasesModule,
  { ImportScreen, NoteEditForm } = routeScreensModule,
  NoteEditorEmptyPanel = function NoteEditorEmptyPanel(): JSX.Element {
    return (
      <EmptyCatalogPanel
        body="Notes live inside collections, and there are none yet."
        heading="Notes"
      />
    );
  },
  LoadingCollectionsPanel = function LoadingCollectionsPanel(): JSX.Element {
    return (
      <section class="screen-stack narrow-stack">
        <div class="panel">
          <p class="muted">Loading collections…</p>
        </div>
      </section>
    );
  },
  Redirect = function Redirect(
    properties: Readonly<RedirectProperties>,
  ): JSX.Element {
    const navigate = useNavigate();
    createEffect(
      () => properties.to,
      (target) => {
        navigate(target, { replace: true });
      },
    );
    return <></>;
  },
  navigateLegacyShowcase = function navigateLegacyShowcase(
    navigate: ReturnType<typeof useNavigate>,
    id: string,
    search: string,
  ): void {
    navigate(`${SHOWCASE_ROUTES.showcase(id)}${search}`, { replace: true });
  },
  navigateShowcaseEdit = function navigateShowcaseEdit(
    navigate: ReturnType<typeof useNavigate>,
    id: string,
    search: string,
  ): void {
    let pathname = SHOWCASE_ROUTES.showcase(id);
    if (id === NEW_SHOWCASE_ID) {
      pathname = SHOWCASE_ROUTES.showcases;
    }
    navigate(`${pathname}${search}`, { replace: true });
  },
  useRedirectNavigation = function useRedirectNavigation(): Readonly<{
    readonly id: () => string;
    readonly search: () => string;
    readonly navigate: ReturnType<typeof useNavigate>;
  }> {
    const parameters = useParams(),
      location = useLocation(),
      navigate = useNavigate();
    return {
      id: () => parameters.id ?? "",
      navigate,
      search: () => location.search,
    };
  },
  LegacyShowcaseRedirect = function LegacyShowcaseRedirect(): JSX.Element {
    const navigation = useRedirectNavigation();
    createEffect(
      () => ({ id: navigation.id(), search: navigation.search() }),
      (current) => {
        navigateLegacyShowcase(navigation.navigate, current.id, current.search);
      },
    );
    return <></>;
  },
  ShowcaseEditRedirect = function ShowcaseEditRedirect(): JSX.Element {
    const navigation = useRedirectNavigation();
    createEffect(
      () => ({ id: navigation.id(), search: navigation.search() }),
      (current) => {
        navigateShowcaseEdit(navigation.navigate, current.id, current.search);
      },
    );
    return <></>;
  },
  firstCollection = function firstCollection(collections: {
    readonly collections: readonly { readonly id: number }[];
  }): { readonly id: number } | undefined {
    return collections.collections.at(0);
  },
  // eslint-disable-next-line max-lines-per-function -- wires the note editor destination to collection state.
  NoteEditorDestination = function NoteEditorDestination(): JSX.Element {
    const collections = useCollections(),
      parameters = useParams(),
      isEmpty = createMemo(() => {
        const libraryIsEmpty = isEmptyLibrary({
          collections: collections.collections,
          collectionsError: collections.collectionsError,
          loadingCollections: collections.loadingCollections,
        });
        return libraryIsEmpty;
      }),
      collectionId = createMemo(() => firstCollection(collections)?.id);
    return (
      <Show
        when={isEmpty()}
        fallback={
          <NoteEditForm
            noteId={parameters.id}
            selectedCollectionId={collectionId()}
          />
        }
      >
        <NoteEditorEmptyPanel />
      </Show>
    );
  },
  EmptyCollectionsPanel = function EmptyCollectionsPanel(): JSX.Element {
    return (
      <EmptyCatalogPanel
        body="Organize banknotes into collections, then add notes to each one."
        heading="Collections"
      />
    );
  },
  // eslint-disable-next-line max-lines-per-function -- redirects the collections home to the first collection.
  CollectionHomeRedirect = function CollectionHomeRedirect(): JSX.Element {
    const collections = useCollections(),
      navigate = useNavigate(),
      target = createMemo(() => firstCollection(collections));
    createEffect(
      () => target()?.id,
      (targetId) => {
        if (targetId !== undefined) {
          navigate(CATALOG_ROUTES.collection(targetId), { replace: true });
        }
      },
    );
    return (
      <Switch>
        <Match when={collections.loadingCollections}>
          <LoadingCollectionsPanel />
        </Match>
        <Match when={target() === undefined}>
          <EmptyCollectionsPanel />
        </Match>
      </Switch>
    );
  },
  ImportScreenRoute = function ImportScreenRoute(): JSX.Element {
    const collections = useCollections(),
      showcases = useShowcases();
    return (
      <ImportScreen
        collections={collections.collections}
        collectionsError={collections.collectionsError}
        loadingCollections={collections.loadingCollections}
        loadingShowcases={showcases.loadingShowcases}
        showcases={showcases.showcases}
        showcasesError={showcases.showcasesError}
      />
    );
  },
  DefaultRedirect = function DefaultRedirect(): JSX.Element {
    return <Redirect to={DEFAULT_DESTINATION} />;
  },
  appRouteDestinationsModule = {
    CollectionHomeRedirect,
    DefaultRedirect,
    ImportScreenRoute,
    LegacyShowcaseRedirect,
    NoteEditorDestination,
    ShowcaseEditRedirect,
  };

export default appRouteDestinationsModule;
