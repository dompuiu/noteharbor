import type { Dispatch, ReactNode, SetStateAction } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Collection } from "../types/domain";
import type { ConnectionReason } from "../types/api";
import apiModule from "./api";
import connectionModule from "./connection";

let {
    createCollection,
    deleteCollection,
    getCollections,
    renameCollection,
    reorderCollections,
  } = apiModule,
  { isConnectionReason, subscribeConnectionFailure } = connectionModule;

interface PendingCollection {
  id: "new";
  name: string;
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface CollectionsContextValue {
  collections: Collection[];
  collectionsError: string;
  collectionsErrorReason: ConnectionReason | undefined;
  connectionLostReason: ConnectionReason | undefined;
  createCollection: (name?: string) => Promise<Collection>;
  deleteCollection: (
    collectionId: number,
  ) => Promise<{ nextCollectionId: number | undefined }>;
  loadingCollections: boolean;
  markDisconnected: (reason: unknown) => void;
  pendingCollection: PendingCollection | undefined;
  beginPendingCollection: () => void;
  updatePendingCollectionName: (name: string) => void;
  discardPendingCollection: () => boolean;
  refreshCollections: () => Promise<void>;
  renameCollection: (collectionId: number, name: string) => Promise<Collection>;
  reorderCollections: (ids: number[]) => Promise<Collection[]>;
  setCollectionNoteCount: (collectionId: number, count: number) => void;
}

const CollectionsContext = createContext<CollectionsContextValue | undefined>(
    undefined,
  ),
  requestCollections = function requestCollections(): Promise<CollectionsLoad> {
    return getCollections().then(
      (payload) => ({
        collections: (payload.collections as Collection[] | undefined) ?? [],
        ok: true,
      }),
      (error: unknown) => ({ error, ok: false }),
    );
  },
  collectionErrorReason = function collectionErrorReason(
    error: unknown,
  ): ConnectionReason {
    if (error && typeof error === "object" && "reason" in error) {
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
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  },
  useCollectionsConnectionState = function useCollectionsConnectionState() {
    const [collections, setCollections] = useState<Collection[]>([]),
      [loadingCollections, setLoadingCollections] = useState(true),
      [collectionsError, setCollectionsError] = useState(""),
      // Why the last load failed, in the shell's connection vocabulary ('server',
      // 'database', 'generic'). The shell reads its connection state from this load
      // Instead of running a separate health probe before the first paint.
      [collectionsErrorReason, setCollectionsErrorReason] = useState<
        ConnectionReason | undefined
      >(undefined),
      // A connection failure reported by a screen's load after boot. Unlike
      // `collectionsErrorReason` it is not tied to this provider's own load, so a
      // Dead server on a route change reaches the same card as a dead server at
      // Boot. Only server/database failures qualify; everything else stays with
      // The screen that failed.
      [connectionLostReason, setConnectionLostReason] = useState<
        ConnectionReason | undefined
      >(undefined),
      // Each reported connection failure outranks an older in-flight load's
      // Success: only a load started after the last failure may clear it.
      connectionFailureVersionRef = useRef(0);
    {
      const markDisconnected = useCallback((reason: unknown): void => {
        if (
          isConnectionReason(reason) &&
          (reason === "server" || reason === "database")
        ) {
          connectionFailureVersionRef.current += 1;
          setConnectionLostReason(reason);
        }
      }, []);

      return {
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
      };
    }
  },
  useCollectionsLoader = function useCollectionsLoader() {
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
      const applyCollectionsLoad = useCallback(
        (result: CollectionsLoad, failureVersion: number): void => {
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
        },
        [
          connectionFailureVersionRef,
          markDisconnected,
          setCollections,
          setCollectionsError,
          setCollectionsErrorReason,
          setConnectionLostReason,
        ],
      );
      {
        const loadCollections = useCallback(async (): Promise<void> => {
          const failureVersion = connectionFailureVersionRef.current,
            result = await requestCollections();
          applyCollectionsLoad(result, failureVersion);
          setLoadingCollections(false);
        }, [
          applyCollectionsLoad,
          connectionFailureVersionRef,
          setLoadingCollections,
        ]);
        {
          const refreshCollections = useCallback(async (): Promise<void> => {
            setLoadingCollections(true);
            setCollectionsError("");
            setCollectionsErrorReason(undefined);
            await loadCollections();
          }, [
            loadCollections,
            setCollectionsError,
            setCollectionsErrorReason,
            setLoadingCollections,
          ]);

          useEffect(() => {
            let active = true;
            const failureVersion = connectionFailureVersionRef.current;

            void requestCollections().then((result) => {
              if (!active) {
                return;
              }

              applyCollectionsLoad(result, failureVersion);
              setLoadingCollections(false);
            });

            return () => {
              active = false;
            };
          }, [
            applyCollectionsLoad,
            connectionFailureVersionRef,
            setLoadingCollections,
          ]);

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
  useCollectionRows = function useCollectionRows(
    setCollections: Dispatch<SetStateAction<Collection[]>>,
  ) {
    // Reconcile the list from a single server row after a mutation, rather than
    // Refetching every collection. A full refresh flips `loadingCollections`
    // (blanking the table) and can drop the caller's just-landed focus — neither
    // Of which a one-row change should do.
    const applyCollectionRow = useCallback(
      (updatedCollection: Collection | undefined): void => {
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
      },
      [setCollections],
    );
    {
      // The collection rows carry a note count from the list payload. Note
      // Mutations happen on the Table screen, which owns the authoritative rows, so
      // It reports the landed count back here instead of refetching every
      // Collection — a full refresh would blank the table it just painted and drop
      // The collector's place. The rail repaints from this one row.
      const setCollectionNoteCount = useCallback(
        (collectionId: number, count: number): void => {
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

            if (
              next.some((collection, index) => collection !== current[index])
            ) {
              return next;
            }
            return current;
          });
        },
        [setCollections],
      );

      return { applyCollectionRow, setCollectionNoteCount };
    }
  },
  usePendingCollectionDraft = function usePendingCollectionDraft() {
    // A not-yet-saved collection started from `+ New collection`. It renders as
    // A draft row in the sidebar and an empty edit canvas; Save POSTs it, while
    // Cancel or leaving the `new` route discards it without a request.
    const [pendingCollection, setPendingCollection] = useState<
        PendingCollection | undefined
      >(undefined),
      // The staged row as it stands right now, kept in step by the handlers below
      // Rather than derived on render. A Save clears the state and navigates in
      // One batch, so the route-change effect still sees a stale `pendingCollection`;
      // This ref lets it tell "saved" from "discarded" and announce only the real
      // Discard.
      pendingCollectionRef = useRef<PendingCollection | undefined>(undefined);
    {
      // One writer for the staged row: the ref answers synchronously (a discard is
      // One-shot) and the state is what the rail renders, so they never drift.
      const stagePendingCollection = useCallback(
        (next: PendingCollection | undefined): void => {
          pendingCollectionRef.current = next;
          setPendingCollection(next);
        },
        [],
      );
      {
        const beginPendingCollection = useCallback((): void => {
          if (!pendingCollectionRef.current) {
            stagePendingCollection({ id: "new", name: "Collection" });
          }
        }, [stagePendingCollection]);
        {
          // The draft's name follows the canvas field on every keystroke, so the rail
          // Reads the name about to be saved rather than the placeholder it started
          // With. Nothing POSTs.
          const updatePendingCollectionName = useCallback(
            (name: string): void => {
              if (pendingCollectionRef.current) {
                stagePendingCollection({
                  ...pendingCollectionRef.current,
                  name,
                });
              }
            },
            [stagePendingCollection],
          );
          {
            // Answers true when this call dropped a staged row, so the caller announces
            // Only a real discard and a Save's clear is never mistaken for one.
            const discardPendingCollection = useCallback((): boolean => {
              if (!pendingCollectionRef.current) {
                return false;
              }

              stagePendingCollection(undefined);
              return true;
            }, [stagePendingCollection]);

            return {
              beginPendingCollection,
              discardPendingCollection,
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
    applyCollectionRow: (updatedCollection: Collection | undefined) => void,
  ) {
    const {
      beginPendingCollection,
      discardPendingCollection,
      pendingCollection,
      stagePendingCollection,
      updatePendingCollectionName,
    } = usePendingCollectionDraft();
    {
      const handleCreateCollection = useCallback(
        async (name?: string): Promise<Collection> => {
          const payload = await createCollection(name),
            createdCollection = payload.collection as Collection | undefined;

          if (createdCollection) {
            applyCollectionRow(createdCollection);
            // A pending draft (if any) is now real; drop it so the sidebar shows
            // Only the server row. Clearing both says the draft was saved, not
            // Discarded.
            stagePendingCollection(undefined);
          }

          return createdCollection!;
        },
        [applyCollectionRow, stagePendingCollection],
      );

      return {
        beginPendingCollection,
        discardPendingCollection,
        handleCreateCollection,
        pendingCollection,
        updatePendingCollectionName,
      };
    }
  },
  useCollectionOrdering = function useCollectionOrdering(
    applyCollectionRow: (updatedCollection: Collection | undefined) => void,
    collections: Collection[],
    setCollections: Dispatch<SetStateAction<Collection[]>>,
  ) {
    const handleRenameCollection = useCallback(
      async (collectionId: number, name: string): Promise<Collection> => {
        const payload = await renameCollection(collectionId, name);
        applyCollectionRow(payload.collection);
        return payload.collection;
      },
      [applyCollectionRow],
    );
    {
      const handleReorderCollections = useCallback(
        async (ids: number[]): Promise<Collection[]> => {
          const payload = await reorderCollections(ids),
            nextCollections =
              (payload.collections as Collection[] | undefined) ?? [];
          // Apply the server's order directly instead of round-tripping through
          // `refreshCollections`: a reorder is not a load, and flipping the loading
          // Flag would blank the table mid-drag.
          setCollections(nextCollections);
          return nextCollections;
        },
        [setCollections],
      );
      {
        const handleDeleteCollection = useCallback(
          async (
            collectionId: number,
          ): Promise<{ nextCollectionId: number | undefined }> => {
            const index = collections.findIndex(
                (collection) => collection.id === collectionId,
              ),
              nextCollection =
                (collections.at(index + 1) as Collection | undefined) ??
                (collections.at(index - 1) as Collection | undefined) ??
                collections.find(
                  (collection) => collection.id !== collectionId,
                ) ??
                undefined;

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
          },
          [collections, setCollections],
        );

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
    children: ReactNode;
  }) {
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
        useCollectionRows(setCollections);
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
          } = useCollectionOrdering(
            applyCollectionRow,
            collections,
            setCollections,
          );
          {
            const value = useMemo<CollectionsContextValue>(
              () => ({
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
              }),
              // The handlers close over the state above, so keying the value on that
              // State keeps the context stable when nothing has changed.
              [
                collections,
                collectionsError,
                collectionsErrorReason,
                connectionLostReason,
                loadingCollections,
                pendingCollection,
                beginPendingCollection,
                discardPendingCollection,
                handleCreateCollection,
                handleDeleteCollection,
                handleRenameCollection,
                handleReorderCollections,
                markDisconnected,
                refreshCollections,
                setCollectionNoteCount,
                updatePendingCollectionName,
              ],
            );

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
  | { ok: true; collections: Collection[] }
  | { ok: false; error: unknown };

export default collectionsModule;
