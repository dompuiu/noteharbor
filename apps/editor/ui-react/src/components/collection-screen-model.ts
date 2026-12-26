"use no memo";

import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import chooseLazy from "../lib/choose-lazy";
import collectionRouteNotFound from "../lib/collection-route";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import routesModule from "../lib/routes";
import toastModule from "./toast";
import useCollectionEditing from "../lib/use-collection-editing";
import { useParams } from "react-router-dom";

type CollectionsApi = ReturnType<typeof collectionsModule.useCollections>;
type CollectionEditing = Readonly<ReturnType<typeof useCollectionEditing>>;
type EditingOptions = Parameters<typeof useCollectionEditing>[0];
type ToastHost = LockedReferenceObject<UiTypes.ToastHandle | null> | undefined;

interface CollectionScreenRoute {
  readonly collectionId: number;
  readonly isEditMode: boolean;
  readonly isNew: boolean;
}

interface CollectionDestination {
  readonly collection: DomainTypes.Collection | undefined;
  readonly notFound: boolean;
}

interface CollectionEditingBundle {
  readonly dialog: LockedReactNode;
  readonly editing: CollectionEditing;
}

interface CollectionScreenContext {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionsApi: CollectionsApi;
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly confirmOpen: boolean;
  readonly route: CollectionScreenRoute;
  readonly toastHost: ToastHost;
}

interface CollectionScreenModel
  extends
    CollectionDestination,
    CollectionEditingBundle,
    CollectionScreenRoute {
  readonly collectionsApi: CollectionsApi;
}

const { NEW_COLLECTION_ID } = routesModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  findCollection = function findCollection(
    collections: readonly DomainTypes.Collection[],
    collectionId: number,
  ): DomainTypes.Collection | undefined {
    return collections.find((entry) => entry.id === collectionId) ?? undefined;
  },
  useCollectionScreenRoute = function useCollectionScreenRoute(
    mode: "edit" | "view",
  ): CollectionScreenRoute {
    const { id } = useParams(),
      collectionId = Number(id);
    return {
      collectionId,
      isEditMode: mode === "edit",
      isNew: id === NEW_COLLECTION_ID,
    };
  },
  buildNotFoundOptions = function buildNotFoundOptions(
    route: CollectionScreenRoute,
    collection: DomainTypes.Collection | undefined,
    collectionsApi: CollectionsApi,
  ): Parameters<typeof collectionRouteNotFound>[0] {
    return {
      collection,
      collectionId: route.collectionId,
      collectionsError: collectionsApi.collectionsError,
      isNew: route.isNew,
      loadingCollections: collectionsApi.loadingCollections,
    };
  },
  useCollectionDestination = function useCollectionDestination(
    route: CollectionScreenRoute,
    collectionsApi: CollectionsApi,
  ): CollectionDestination {
    const collection = chooseLazy(
      route.isNew,
      (): undefined => undefined,
      () => findCollection(collectionsApi.collections, route.collectionId),
    );
    return {
      collection,
      notFound: collectionRouteNotFound(
        buildNotFoundOptions(route, collection, collectionsApi),
      ),
    };
  },
  buildCollectionEditingOptions = function buildCollectionEditingOptions(
    context: CollectionScreenContext,
  ): EditingOptions {
    return {
      ...context.collectionsApi,
      collection: context.collection,
      collectionId: context.route.collectionId,
      confirm: context.confirm,
      confirmOpen: context.confirmOpen,
      editMode: context.route.isEditMode,
      isNew: context.route.isNew,
      toastHost: context.toastHost,
    };
  },
  useCollectionScreenEditing = function useCollectionScreenEditing(
    route: CollectionScreenRoute,
    collectionsApi: CollectionsApi,
    collection: DomainTypes.Collection | undefined,
  ): CollectionEditingBundle {
    const { confirm, dialog, isOpen: confirmOpen } = useConfirmation(),
      toastHost = useToastHost(),
      context: CollectionScreenContext = {
        collection,
        collectionsApi,
        confirm,
        confirmOpen,
        route,
        toastHost,
      };
    return {
      dialog,
      editing: useCollectionEditing(buildCollectionEditingOptions(context)),
    };
  },
  useCollectionScreenModel = function useCollectionScreenModel(
    mode: "edit" | "view",
  ): CollectionScreenModel {
    const route = useCollectionScreenRoute(mode),
      collectionsApi = useCollections(),
      destination = useCollectionDestination(route, collectionsApi),
      editingState = useCollectionScreenEditing(
        route,
        collectionsApi,
        destination.collection,
      );
    return { ...route, ...destination, ...editingState, collectionsApi };
  },
  collectionScreenModelModule = {
    useCollectionScreenModel,
  };

export default collectionScreenModelModule;
