/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Provider factory composes its store, loader, and mutation helpers; Solid store drafts are mutable by contract. */
import { createContext, createStore, onSettled, useContext } from "solid-js";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import type PendingCollection from "./collection-pending-types";
import apiModule from "./api";
import connectionModule from "./connection";
import errorMessage from "./error-message";

interface CollectionsContextValue {
  readonly beginPendingCollection: () => void;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
  readonly connectionLostReason: ApiTypes.ConnectionReason | undefined;
  readonly createCollection: (name?: string) => Promise<DomainTypes.Collection>;
  readonly deleteCollection: (
    collectionId: number,
  ) => Promise<{ nextCollectionId: number | undefined }>;
  readonly discardPendingCollection: () => boolean;
  readonly loadingCollections: boolean;
  readonly markDisconnected: (reason: unknown) => void;
  readonly pendingCollection: PendingCollection | undefined;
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
  readonly updatePendingCollectionName: (name: string) => void;
}

interface CollectionsState {
  collections: DomainTypes.Collection[];
  collectionsError: string;
  collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
  connectionLostReason: ApiTypes.ConnectionReason | undefined;
  loadingCollections: boolean;
  pendingCollection: PendingCollection | undefined;
}

type CollectionsLoad =
  | {
      readonly ok: true;
      readonly collections: readonly DomainTypes.Collection[];
    }
  | { readonly ok: false; readonly error: unknown };

const { createCollection, deleteCollection, getCollections } = apiModule,
  { renameCollection, reorderCollections } = apiModule,
  { subscribeConnectionFailure } = connectionModule,
  emptyState: CollectionsState = {
    collections: [],
    collectionsError: "",
    collectionsErrorReason: undefined,
    connectionLostReason: undefined,
    loadingCollections: true,
    pendingCollection: undefined,
  },
  CollectionsContext = createContext<CollectionsContextValue>(),
  requestCollections =
    async function requestCollections(): Promise<CollectionsLoad> {
      let payload: Partial<ApiTypes.CollectionsPayload> = {};
      try {
        payload = await getCollections();
      } catch (error) {
        return { error, ok: false };
      }
      return { collections: payload.collections ?? [], ok: true };
    },
  collectionErrorReason = function collectionErrorReason(
    error: unknown,
  ): ApiTypes.ConnectionReason {
    if (
      error !== null &&
      error !== undefined &&
      typeof error === "object" &&
      "reason" in error
    ) {
      const { reason } = error;
      if (reason === "server" || reason === "database") {
        return reason;
      }
    }
    return "generic";
  },
  isGoneConnectionReason = function isGoneConnectionReason(
    reason: unknown,
  ): reason is ApiTypes.ConnectionReason {
    return reason === "server" || reason === "database";
  },
  findNextCollection = function findNextCollection(
    collections: readonly DomainTypes.Collection[],
    collectionId: number,
  ): DomainTypes.Collection | undefined {
    const index = collections.findIndex(
      (collection) => collection.id === collectionId,
    );
    if (index !== -1) {
      const next = collections.at(index + 1) ?? collections.at(index - 1);
      if (next !== undefined && next.id !== collectionId) {
        return next;
      }
    }
    return collections.find((collection) => collection.id !== collectionId);
  },
  createCollectionsValue =
    function createCollectionsValue(): CollectionsContextValue {
      let failureVersion = 0;
      const [state, setState] = createStore<CollectionsState>({
          ...emptyState,
        }),
        pendingReference: { value?: PendingCollection } = {},
        markDisconnected = function markDisconnected(reason: unknown): void {
          if (!isGoneConnectionReason(reason)) {
            return;
          }
          failureVersion += 1;
          setState((draft) => {
            draft.connectionLostReason = reason;
          });
        },
        applyLoadedCollections = function applyLoadedCollections(
          collections: readonly DomainTypes.Collection[],
          loadFailureVersion: number,
        ): void {
          setState((draft) => {
            draft.collections = [...collections];
            if (failureVersion === loadFailureVersion) {
              draft.connectionLostReason = undefined;
            }
          });
        },
        applyFailedCollections = function applyFailedCollections(
          error: unknown,
        ): void {
          const reason = collectionErrorReason(error);
          setState((draft) => {
            draft.collectionsError = errorMessage(error);
            draft.collectionsErrorReason = reason;
          });
          markDisconnected(reason);
        },
        applyCollectionsLoad = function applyCollectionsLoad(
          result: CollectionsLoad,
          loadFailureVersion: number,
        ): void {
          if (result.ok) {
            applyLoadedCollections(result.collections, loadFailureVersion);
            return;
          }
          applyFailedCollections(result.error);
        },
        refreshCollections =
          async function refreshCollections(): Promise<void> {
            setState((draft) => {
              draft.collectionsError = "";
              draft.collectionsErrorReason = undefined;
              draft.loadingCollections = true;
            });
            const loadFailureVersion = failureVersion,
              result = await requestCollections();
            applyCollectionsLoad(result, loadFailureVersion);
            setState((draft) => {
              draft.loadingCollections = false;
            });
          },
        applyCollectionRow = function applyCollectionRow(
          updatedCollection: DomainTypes.Collection | undefined,
        ): void {
          if (!updatedCollection) {
            return;
          }
          setState((draft) => {
            const index = draft.collections.findIndex(
              (collection) => collection.id === updatedCollection.id,
            );
            if (index === -1) {
              draft.collections.push(updatedCollection);
              return;
            }
            draft.collections[index] = {
              ...draft.collections[index],
              ...updatedCollection,
            };
          });
        },
        stagePendingCollection = function stagePendingCollection(
          next?: PendingCollection,
        ): void {
          pendingReference.value = next;
          setState((draft) => {
            draft.pendingCollection = next;
          });
        },
        beginPendingCollection = function beginPendingCollection(): void {
          if (!pendingReference.value) {
            stagePendingCollection({ id: "new", name: "Collection" });
          }
        },
        updatePendingCollectionName = function updatePendingCollectionName(
          name: string,
        ): void {
          if (pendingReference.value) {
            stagePendingCollection({ ...pendingReference.value, name });
          }
        },
        // eslint-disable-next-line unicorn-js/consistent-boolean-name -- provider API name matches the React context.
        discardPendingCollection = (): boolean => {
          if (!pendingReference.value) {
            return false;
          }
          stagePendingCollection();
          return true;
        },
        handleCreateCollection = async function handleCreateCollection(
          name?: string,
        ): Promise<DomainTypes.Collection> {
          const payload = await createCollection(name),
            createdCollection = payload.collection;
          applyCollectionRow(createdCollection);
          stagePendingCollection();
          return createdCollection;
        },
        handleDeleteCollection = async function handleDeleteCollection(
          collectionId: number,
        ): Promise<{ nextCollectionId: number | undefined }> {
          const collections = [...state.collections],
            nextCollection = findNextCollection(collections, collectionId);
          await deleteCollection(collectionId);
          setState((draft) => {
            draft.collections = draft.collections.filter(
              (collection) => collection.id !== collectionId,
            );
          });
          return { nextCollectionId: nextCollection?.id };
        },
        handleRenameCollection = async function handleRenameCollection(
          collectionId: number,
          name: string,
        ): Promise<DomainTypes.Collection> {
          const payload = await renameCollection(collectionId, name);
          applyCollectionRow(payload.collection);
          return payload.collection;
        },
        handleReorderCollections = async function handleReorderCollections(
          ids: readonly number[],
        ): Promise<readonly DomainTypes.Collection[]> {
          const payload = await reorderCollections(ids),
            nextCollections = payload.collections;
          setState((draft) => {
            draft.collections = [...nextCollections];
          });
          return nextCollections;
        },
        setCollectionNoteCount = function setCollectionNoteCount(
          collectionId: number,
          count: number,
        ): void {
          if (
            !Number.isInteger(collectionId) ||
            !Number.isInteger(count) ||
            count < 0
          ) {
            return;
          }
          setState((draft) => {
            for (const collection of draft.collections) {
              if (collection.id === collectionId) {
                Reflect.set(collection, "note_count", count);
                return;
              }
            }
          });
        };

      onSettled(() => {
        let isActive = true;
        const loadFailureVersion = failureVersion;
        void requestCollections().then((result) => {
          if (!isActive) {
            return;
          }
          applyCollectionsLoad(result, loadFailureVersion);
          setState((draft) => {
            draft.loadingCollections = false;
          });
        });
        return (): void => {
          isActive = false;
        };
      });
      onSettled(() => subscribeConnectionFailure(markDisconnected));

      return {
        beginPendingCollection,
        get collections(): readonly DomainTypes.Collection[] {
          return state.collections;
        },
        get collectionsError(): string {
          return state.collectionsError;
        },
        get collectionsErrorReason(): ApiTypes.ConnectionReason | undefined {
          return state.collectionsErrorReason;
        },
        get connectionLostReason(): ApiTypes.ConnectionReason | undefined {
          return state.connectionLostReason;
        },
        createCollection: handleCreateCollection,
        deleteCollection: handleDeleteCollection,
        discardPendingCollection,
        get loadingCollections(): boolean {
          return state.loadingCollections;
        },
        markDisconnected,
        get pendingCollection(): PendingCollection | undefined {
          return state.pendingCollection;
        },
        refreshCollections,
        renameCollection: handleRenameCollection,
        reorderCollections: handleReorderCollections,
        setCollectionNoteCount,
        updatePendingCollectionName,
      };
    },
  CollectionsProvider = function CollectionsProvider(properties: {
    readonly children?: JSX.Element;
  }): JSX.Element {
    const value = createCollectionsValue();
    return (
      <CollectionsContext value={value}>
        {properties.children}
      </CollectionsContext>
    );
  },
  useCollections = function useCollections(): CollectionsContextValue {
    return useContext(CollectionsContext);
  },
  collectionsModule = {
    CollectionsProvider,
    useCollections,
  };

export default collectionsModule;
