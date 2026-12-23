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

const { collectionOrdering, collectionRows } = mutationsModule,
  { useCollectionsLoader } = loaderModule,
  { usePendingCollection } = pendingModule,
  CollectionsContext = createContext<CollectionsContextValue | undefined>(
    undefined,
  ),
  CollectionsProvider = function CollectionsProvider({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    const {
      collections,
      collectionsError,
      collectionsErrorReason,
      connectionLostReason,
      loadingCollections,
      markDisconnected,
      refreshCollections,
      setCollections,
    } = useCollectionsLoader();
    {
      const { applyCollectionRow, setCollectionNoteCount } =
        collectionRows(setCollections);
      {
        const {
          beginPendingCollection,
          discardPendingCollection,
          handleCreateCollection,
          pendingCollection,
          updatePendingCollectionName,
        } = usePendingCollection(applyCollectionRow);
        {
          const {
            handleDeleteCollection,
            handleRenameCollection,
            handleReorderCollections,
          } = collectionOrdering(
            applyCollectionRow,
            collections,
            setCollections,
          );
          {
            const value: CollectionsContextValue = {
              beginPendingCollection,
              collections,
              collectionsError,
              collectionsErrorReason,
              connectionLostReason,
              createCollection: handleCreateCollection,
              deleteCollection: handleDeleteCollection,
              discardPendingCollection,
              loadingCollections,
              markDisconnected,
              pendingCollection,
              refreshCollections,
              renameCollection: handleRenameCollection,
              reorderCollections: handleReorderCollections,
              setCollectionNoteCount,
              updatePendingCollectionName,
            };

            return (
              <CollectionsContext.Provider value={value}>
                {children}
              </CollectionsContext.Provider>
            );
          }
        }
      }
    }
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
