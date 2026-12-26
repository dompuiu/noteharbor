"use no memo";

import { type JSX, createContext, useContext } from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type PendingCollection from "./collection-pending-types";
import loaderModule from "./collections-loader";
import mutationsModule from "./collections-mutations";
import pendingModule from "./collections-pending";

interface CollectionsContextValue {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
  readonly connectionLostReason: ApiTypes.ConnectionReason | undefined;
  readonly createCollection: (name?: string) => Promise<DomainTypes.Collection>;
  readonly deleteCollection: (
    collectionId: number,
  ) => Promise<{ nextCollectionId: number | undefined }>;
  readonly loadingCollections: boolean;
  readonly markDisconnected: (reason: unknown) => void;
  readonly pendingCollection: PendingCollection | undefined;
  readonly beginPendingCollection: () => void;
  readonly updatePendingCollectionName: (name: string) => void;
  readonly discardPendingCollection: () => boolean;
  readonly refreshCollections: () => Promise<void>;
  readonly renameCollection: (
    collectionId: number,
    name: string,
  ) => Promise<DomainTypes.Collection>;
  readonly reorderCollections: (
    ids: readonly number[],
  ) => Promise<readonly DomainTypes.Collection[]>;
  readonly setCollectionNoteCount: (
    collectionId: number,
    count: number,
  ) => void;
}

type CollectionLoaderFields = Pick<
  CollectionsContextValue,
  | "collections"
  | "collectionsError"
  | "collectionsErrorReason"
  | "connectionLostReason"
  | "loadingCollections"
  | "markDisconnected"
  | "refreshCollections"
>;

type CollectionPendingFields = Pick<
  CollectionsContextValue,
  | "beginPendingCollection"
  | "createCollection"
  | "discardPendingCollection"
  | "pendingCollection"
  | "updatePendingCollectionName"
>;

type CollectionMutationFields = Pick<
  CollectionsContextValue,
  "deleteCollection" | "renameCollection" | "reorderCollections"
>;

type CollectionsLoaderState = ReturnType<typeof useCollectionsLoader>;
type PendingCollectionState = ReturnType<typeof usePendingCollection>;
type CollectionOrderingState = ReturnType<typeof collectionOrdering>;

const { collectionOrdering, collectionRows } = mutationsModule,
  { useCollectionsLoader } = loaderModule,
  { usePendingCollection } = pendingModule,
  CollectionsContext = createContext<CollectionsContextValue | undefined>(
    undefined,
  ),
  collectionLoaderFields = function collectionLoaderFields(
    loaderState: Readonly<CollectionsLoaderState>,
  ): CollectionLoaderFields {
    return {
      collections: loaderState.collections,
      collectionsError: loaderState.collectionsError,
      collectionsErrorReason: loaderState.collectionsErrorReason,
      connectionLostReason: loaderState.connectionLostReason,
      loadingCollections: loaderState.loadingCollections,
      markDisconnected: loaderState.markDisconnected,
      refreshCollections: loaderState.refreshCollections,
    };
  },
  collectionPendingFields = function collectionPendingFields(
    pendingState: Readonly<PendingCollectionState>,
  ): CollectionPendingFields {
    return {
      beginPendingCollection: pendingState.beginPendingCollection,
      createCollection: pendingState.handleCreateCollection,
      discardPendingCollection: pendingState.discardPendingCollection,
      pendingCollection: pendingState.pendingCollection,
      updatePendingCollectionName: pendingState.updatePendingCollectionName,
    };
  },
  collectionMutationFields = function collectionMutationFields(
    orderingState: Readonly<CollectionOrderingState>,
  ): CollectionMutationFields {
    return {
      deleteCollection: orderingState.handleDeleteCollection,
      renameCollection: orderingState.handleRenameCollection,
      reorderCollections: orderingState.handleReorderCollections,
    };
  },
  useCollectionsProviderContext =
    function useCollectionsProviderContext(): CollectionsContextValue {
      const loaderState = useCollectionsLoader(),
        rowOperations = collectionRows(loaderState.setCollections),
        pendingState = usePendingCollection(rowOperations.applyCollectionRow),
        orderingState = collectionOrdering(
          rowOperations.applyCollectionRow,
          loaderState.collections,
          loaderState.setCollections,
        );

      return {
        ...collectionLoaderFields(loaderState),
        ...collectionMutationFields(orderingState),
        ...collectionPendingFields(pendingState),
        setCollectionNoteCount: rowOperations.setCollectionNoteCount,
      };
    },
  CollectionsProvider = function CollectionsProvider({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    const value = useCollectionsProviderContext();
    return (
      <CollectionsContext.Provider value={value}>
        {children}
      </CollectionsContext.Provider>
    );
  },
  useCollections = function useCollections(): CollectionsContextValue {
    const context = useContext(CollectionsContext);

    if (!context) {
      throw new Error(
        "useCollections must be used inside CollectionsProvider.",
      );
    }

    return context;
  },
  collectionsModule = {
    CollectionsProvider,
    useCollections,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { CollectionsContextValue };

export default collectionsModule;
