"use no memo";

import { Navigate, useLocation, useParams } from "react-router-dom";
import type DomainTypes from "../types/domain";
import EmptyCatalogPanel from "./app-empty-catalog";
import type { JSX } from "react";
import collectionsModule from "../lib/collections";
import routeScreensModule from "./app-route-screens";
import routesModule from "../lib/routes";

interface NoteEditorDestinationProperties {
  readonly emptyLibrary: boolean;
  readonly selectedCollectionId: number | undefined;
}

const { CATALOG_ROUTES, NEW_SHOWCASE_ID, SHOWCASE_ROUTES } = routesModule,
  { useCollections } = collectionsModule,
  { NoteEditForm } = routeScreensModule,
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
      <section className="screen-stack narrow-stack">
        <div className="panel">
          <p className="muted">Loading collections…</p>
        </div>
      </section>
    );
  },
  NoteEditorDestination = function NoteEditorDestination({
    emptyLibrary,
    selectedCollectionId,
  }: NoteEditorDestinationProperties): JSX.Element {
    const { id: noteId } = useParams<{ id: string }>();

    if (emptyLibrary) {
      return <NoteEditorEmptyPanel />;
    }

    return (
      <NoteEditForm
        noteId={noteId}
        selectedCollectionId={selectedCollectionId}
      />
    );
  },
  CollectionsHomeContent = function CollectionsHomeContent({
    collections,
  }: {
    readonly collections: readonly DomainTypes.Collection[];
  }): JSX.Element {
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
  },
  // The collections home has no canvas of its own: it resolves to the first
  // Collection in sidebar order, or to the empty-library prompt when there is
  // Nothing to show yet. This is also where `/`, unknown paths, and the
  // Retired `/catalog/banknotes` address land.
  CollectionHomeRedirect = function CollectionHomeRedirect(): JSX.Element {
    const { collections, loadingCollections } = useCollections();

    if (loadingCollections) {
      return <LoadingCollectionsPanel />;
    }

    return <CollectionsHomeContent collections={collections} />;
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
  appRouteDestinationsModule = {
    CollectionHomeRedirect,
    LegacyShowcaseRedirect,
    NoteEditorDestination,
    ShowcaseEditRedirect,
  };

export default appRouteDestinationsModule;
