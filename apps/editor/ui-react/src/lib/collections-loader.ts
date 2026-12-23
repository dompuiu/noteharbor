import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";

type CollectionsLoad =
  | {
      readonly ok: true;
      readonly collections: readonly DomainTypes.Collection[];
    }
  | { readonly ok: false; readonly error: unknown };

const { getCollections } = apiModule,
  { isConnectionReason, subscribeConnectionFailure } = connectionModule,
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
  collectionsLoaderModule = {
    useCollectionsLoader,
  };

export default collectionsLoaderModule;
