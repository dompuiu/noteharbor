import {
  type Dispatch,
  type JSX,
  type RefObject,
  type SetStateAction,
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";

interface PendingCollection {
  readonly id: "new";
  readonly name: string;
}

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

const {
    createCollection,
    deleteCollection,
    getCollections,
    renameCollection,
    reorderCollections,
  } = apiModule,
  { isConnectionReason, subscribeConnectionFailure } = connectionModule,
  CollectionsContext = createContext<CollectionsContextValue | undefined>(
    undefined,
  ),
  requestCollections =
    async function requestCollections(): Promise<CollectionsLoad> {
      let payload: Partial<ApiTypes.CollectionsPayload> = {};
      try {
        payload = await getCollections();
      } catch (error) {
        return { error, ok: false };
      }
      return {
        collections: payload.collections ?? [],
        ok: true,
      };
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
  collectionErrorMessage = function collectionErrorMessage(
    error: unknown,
  ): string {
    if (Error.isError(error)) {
      return error.message;
    }
    return String(error);
  },
  useCollectionsConnectionState = function useCollectionsConnectionState(): {
    collections: readonly DomainTypes.Collection[];
    collectionsError: string;
    collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
    connectionFailureVersionRef: RefObject<number>;
    connectionLostReason: ApiTypes.ConnectionReason | undefined;
    loadingCollections: boolean;
    markDisconnected: (reason: unknown) => void;
    setCollections: Dispatch<SetStateAction<readonly DomainTypes.Collection[]>>;
    setCollectionsError: Dispatch<SetStateAction<string>>;
    setCollectionsErrorReason: Dispatch<
      SetStateAction<ApiTypes.ConnectionReason | undefined>
    >;
    setConnectionLostReason: Dispatch<
      SetStateAction<ApiTypes.ConnectionReason | undefined>
    >;
    setLoadingCollections: Dispatch<SetStateAction<boolean>>;
  } {
    const [collections, setCollections] = useState<
        readonly DomainTypes.Collection[]
      >([]),
      [loadingCollections, setLoadingCollections] = useState(true),
      [collectionsError, setCollectionsError] = useState(""),
      // Why the last load failed, in the shell's connection vocabulary ('server',
      // 'database', 'generic'). The shell reads its connection state from this load
      // Instead of running a separate health probe before the first paint.
      [collectionsErrorReason, setCollectionsErrorReason] = useState<
        ApiTypes.ConnectionReason | undefined
      >(),
      // A connection failure reported by a screen's load after boot. Unlike
      // `collectionsErrorReason` it is not tied to this provider's own load, so a
      // Dead server on a route change reaches the same card as a dead server at
      // Boot. Only server/database failures qualify; everything else stays with
      // The screen that failed.
      [connectionLostReason, setConnectionLostReason] = useState<
        ApiTypes.ConnectionReason | undefined
      >(),
      // Each reported connection failure outranks an older in-flight load's
      // Success: only a load started after the last failure may clear it.
      connectionFailureVersionReference = useRef(0);
    {
      const markDisconnected = function markDisconnected(
        reason: unknown,
      ): void {
        if (!(
          isConnectionReason(reason) &&
          (reason === "server" || reason === "database")
        )) {
          return;
        }

        connectionFailureVersionReference.current += 1;
        setConnectionLostReason(reason);
      };

      return {
        collections,
        collectionsError,
        collectionsErrorReason,
        connectionFailureVersionRef: connectionFailureVersionReference,
        connectionLostReason,
        loadingCollections,
        markDisconnected,
        setCollections,
        setCollectionsError,
        setCollectionsErrorReason,
        setConnectionLostReason,
        setLoadingCollections,
      };
    }
  },
  useInitialCollectionsLoad = function useInitialCollectionsLoad({
    applyCollectionsLoad,
    connectionFailureVersionRef,
    setLoadingCollections,
  }: {
    readonly applyCollectionsLoad: (
      result: CollectionsLoad,
      failureVersion: number,
    ) => void;
    readonly connectionFailureVersionRef: LockedReferenceObject<number>;
    readonly setLoadingCollections: Dispatch<SetStateAction<boolean>>;
  }): void {
    const applyInitialCollectionsLoad = useEffectEvent(
      (result: CollectionsLoad, failureVersion: number) => {
        applyCollectionsLoad(result, failureVersion);
      },
    );

    useEffect(() => {
      let isActive = true;
      const failureVersion = connectionFailureVersionRef.current;

      void requestCollections().then((result) => {
        if (!isActive) {
          return;
        }

        applyInitialCollectionsLoad(result, failureVersion);
        setLoadingCollections(false);
      });

      return (): void => {
        isActive = false;
      };
    }, [connectionFailureVersionRef, setLoadingCollections]);
  },
  useCollectionsLoader = function useCollectionsLoader(): {
    collections: readonly DomainTypes.Collection[];
    collectionsError: string;
    collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
    connectionLostReason: ApiTypes.ConnectionReason | undefined;
    loadingCollections: boolean;
    markDisconnected: (reason: unknown) => void;
    refreshCollections: () => Promise<void>;
    setCollections: Dispatch<SetStateAction<readonly DomainTypes.Collection[]>>;
  } {
    const {
      collections,
      collectionsError,
      collectionsErrorReason,
      connectionFailureVersionRef,
      connectionLostReason,
      loadingCollections,
      markDisconnected,
      setCollections,
      setCollectionsError,
      setCollectionsErrorReason,
      setConnectionLostReason,
      setLoadingCollections,
    } = useCollectionsConnectionState();
    {
      const applyCollectionsLoad = function applyCollectionsLoad(
        result: CollectionsLoad,
        failureVersion: number,
      ): void {
        if (result.ok) {
          setCollections(result.collections);
          // A load that lands proves the connection is back unless a newer
          // Failure arrived while this request was in flight.
          if (connectionFailureVersionRef.current === failureVersion) {
            setConnectionLostReason(undefined);
          }
        } else {
          const reason = collectionErrorReason(result.error);
          setCollectionsError(collectionErrorMessage(result.error));
          setCollectionsErrorReason(reason);
          markDisconnected(reason);
        }
      };
      {
        const loadCollections =
          async function loadCollections(): Promise<void> {
            const failureVersion = connectionFailureVersionRef.current,
              result = await requestCollections();
            applyCollectionsLoad(result, failureVersion);
            setLoadingCollections(false);
          };
        {
          const refreshCollections =
            async function refreshCollections(): Promise<void> {
              setLoadingCollections(true);
              setCollectionsError("");
              setCollectionsErrorReason(undefined);
              await loadCollections();
            };

          useInitialCollectionsLoad({
            applyCollectionsLoad,
            connectionFailureVersionRef,
            setLoadingCollections,
          });

          // A screen's load can discover the server or database is gone, so the shell
          // Listens where loads report instead of each parent handing it up.
          useEffect(
            () => subscribeConnectionFailure(markDisconnected),
            [markDisconnected],
          );

          return {
            collections,
            collectionsError,
            collectionsErrorReason,
            connectionLostReason,
            loadingCollections,
            markDisconnected,
            refreshCollections,
            setCollections,
          };
        }
      }
    }
  },
  collectionRows = function collectionRows(
    setCollections: Dispatch<SetStateAction<readonly DomainTypes.Collection[]>>,
  ): {
    applyCollectionRow: (
      updatedCollection: DomainTypes.Collection | undefined,
    ) => void;
    setCollectionNoteCount: (collectionId: number, count: number) => void;
  } {
    // Reconcile the list from a single server row after a mutation, rather than
    // Refetching every collection. A full refresh flips `loadingCollections`
    // (blanking the table) and can drop the caller's just-landed focus — neither
    // Of which a one-row change should do.
    const applyCollectionRow = function applyCollectionRow(
      updatedCollection: DomainTypes.Collection | undefined,
    ): void {
      if (!updatedCollection) {
        return;
      }

      setCollections((current) => {
        const exists = current.some(
          (collection) => collection.id === updatedCollection.id,
        );

        if (!exists) {
          return [...current, updatedCollection];
        }

        return current.map((collection) => {
          if (collection.id === updatedCollection.id) {
            return { ...collection, ...updatedCollection };
          }
          return collection;
        });
      });
    };
    {
      // The collection rows carry a note count from the list payload. Note
      // Mutations happen on the Table screen, which owns the authoritative rows, so
      // It reports the landed count back here instead of refetching every
      // Collection — a full refresh would blank the table it just painted and drop
      // The collector's place. The rail repaints from this one row.
      const setCollectionNoteCount = function setCollectionNoteCount(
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

        setCollections((current) => {
          const next = current.map((collection) => {
            if (
              collection.id !== collectionId ||
              collection.note_count === count
            ) {
              return collection;
            }
            return { ...collection, note_count: count };
          });

          if (next.some((collection, index) => collection !== current[index])) {
            return next;
          }
          return current;
        });
      };

      return { applyCollectionRow, setCollectionNoteCount };
    }
  },
  usePendingCollectionDraft = function usePendingCollectionDraft(): {
    beginPendingCollection: () => void;
    discardPendingCollection: () => boolean;
    pendingCollection: PendingCollection | undefined;
    stagePendingCollection: (next?: PendingCollection) => void;
    updatePendingCollectionName: (name: string) => void;
  } {
    // A not-yet-saved collection started from `+ New collection`. It renders as
    // A draft row in the sidebar and an empty edit canvas; Save POSTs it, while
    // Cancel or leaving the `new` route discards it without a request.
    const [pendingCollection, setPendingCollection] = useState<
        PendingCollection | undefined
      >(),
      // The staged row as it stands right now, kept in step by the handlers below
      // Rather than derived on render. A Save clears the state and navigates in
      // One batch, so the route-change effect still sees a stale `pendingCollection`;
      // This ref lets it tell "saved" from "discarded" and announce only the real
      // Discard.
      pendingCollectionReference = useRef<PendingCollection | undefined>(
        undefined,
      );
    {
      // One writer for the staged row: the ref answers synchronously (a discard is
      // One-shot) and the state is what the rail renders, so they never drift.
      const stagePendingCollection = function stagePendingCollection(
        next?: PendingCollection,
      ): void {
        pendingCollectionReference.current = next;
        setPendingCollection(next);
      };
      {
        const beginPendingCollection = function beginPendingCollection(): void {
          if (!pendingCollectionReference.current) {
            stagePendingCollection({ id: "new", name: "Collection" });
          }
        };
        {
          // The draft's name follows the canvas field on every keystroke, so the rail
          // Reads the name about to be saved rather than the placeholder it started
          // With. Nothing POSTs.
          const updatePendingCollectionName =
            function updatePendingCollectionName(name: string): void {
              if (pendingCollectionReference.current) {
                stagePendingCollection({
                  ...pendingCollectionReference.current,
                  name,
                });
              }
            };
          {
            // Answers true when this call dropped a staged row, so the caller announces
            // Only a real discard and a Save's clear is never mistaken for one.
            const doesDiscardPendingCollection =
              function doesDiscardPendingCollection(): boolean {
                if (!pendingCollectionReference.current) {
                  return false;
                }

                stagePendingCollection();
                return true;
              };

            return {
              beginPendingCollection,
              discardPendingCollection: doesDiscardPendingCollection,
              pendingCollection,
              stagePendingCollection,
              updatePendingCollectionName,
            };
          }
        }
      }
    }
  },
  usePendingCollection = function usePendingCollection(
    applyCollectionRow: (
      updatedCollection: DomainTypes.Collection | undefined,
    ) => void,
  ): {
    beginPendingCollection: () => void;
    discardPendingCollection: () => boolean;
    handleCreateCollection: (name?: string) => Promise<DomainTypes.Collection>;
    pendingCollection: PendingCollection | undefined;
    updatePendingCollectionName: (name: string) => void;
  } {
    const {
      beginPendingCollection,
      discardPendingCollection,
      pendingCollection,
      stagePendingCollection,
      updatePendingCollectionName,
    } = usePendingCollectionDraft();
    {
      const handleCreateCollection = async function handleCreateCollection(
        name?: string,
      ): Promise<DomainTypes.Collection> {
        const payload = await createCollection(name),
          createdCollection = payload.collection;

        applyCollectionRow(createdCollection);
        // A pending draft (if any) is now real; drop it so the sidebar shows
        // Only the server row. Clearing both says the draft was saved, not
        // Discarded.
        stagePendingCollection();

        return createdCollection;
      };

      return {
        beginPendingCollection,
        discardPendingCollection,
        handleCreateCollection,
        pendingCollection,
        updatePendingCollectionName,
      };
    }
  },
  collectionOrdering = function collectionOrdering(
    applyCollectionRow: (
      updatedCollection: DomainTypes.Collection | undefined,
    ) => void,
    collections: readonly DomainTypes.Collection[],
    setCollections: Dispatch<SetStateAction<readonly DomainTypes.Collection[]>>,
  ): {
    handleDeleteCollection: (
      collectionId: number,
    ) => Promise<{ nextCollectionId: number | undefined }>;
    handleRenameCollection: (
      collectionId: number,
      name: string,
    ) => Promise<DomainTypes.Collection>;
    handleReorderCollections: (
      ids: readonly number[],
    ) => Promise<readonly DomainTypes.Collection[]>;
  } {
    const handleRenameCollection = async function handleRenameCollection(
      collectionId: number,
      name: string,
    ): Promise<DomainTypes.Collection> {
      const payload = await renameCollection(collectionId, name);
      applyCollectionRow(payload.collection);
      return payload.collection;
    };
    {
      const handleReorderCollections = async function handleReorderCollections(
        ids: readonly number[],
      ): Promise<readonly DomainTypes.Collection[]> {
        const payload = await reorderCollections(ids),
          nextCollections = payload.collections;
        // Apply the server's order directly instead of round-tripping through
        // `refreshCollections`: a reorder is not a load, and flipping the loading
        // Flag would blank the table mid-drag.
        setCollections(nextCollections);
        return nextCollections;
      };
      {
        const handleDeleteCollection = async function handleDeleteCollection(
          collectionId: number,
        ): Promise<{ nextCollectionId: number | undefined }> {
          const index = collections.findIndex(
              (collection) => collection.id === collectionId,
            ),
            nextCollection =
              collections.at(index + 1) ??
              collections.at(index - 1) ??
              collections.find((collection) => collection.id !== collectionId);

          await deleteCollection(collectionId);

          {
            const remaining = collections.filter(
              (collection) => collection.id !== collectionId,
            );
            setCollections(remaining);
          }

          return {
            nextCollectionId: nextCollection?.id ?? undefined,
          };
        };

        return {
          handleDeleteCollection,
          handleRenameCollection,
          handleReorderCollections,
        };
      }
    }
  },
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

type CollectionsLoad =
  | {
      readonly ok: true;
      readonly collections: readonly DomainTypes.Collection[];
    }
  | { readonly ok: false; readonly error: unknown };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { CollectionsContextValue };

export default collectionsModule;
