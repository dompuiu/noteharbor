import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import collectionsLoaderHelpersModule from "./collections-loader-helpers";
import connectionModule from "./connection";

type CollectionsLoad =
  | {
      readonly ok: true;
      readonly collections: readonly DomainTypes.Collection[];
    }
  | { readonly ok: false; readonly error: unknown };

type CollectionsLoadHandler = (
  result: CollectionsLoad,
  failureVersion: number,
) => void;

type LoadHandlerReference = LockedReferenceObject<CollectionsLoadHandler>;

interface CollectionsConnectionDataState {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
  readonly loadingCollections: boolean;
  readonly setCollections: Dispatch<
    SetStateAction<readonly DomainTypes.Collection[]>
  >;
  readonly setCollectionsError: Dispatch<SetStateAction<string>>;
  readonly setCollectionsErrorReason: Dispatch<
    SetStateAction<ApiTypes.ConnectionReason | undefined>
  >;
  readonly setLoadingCollections: Dispatch<SetStateAction<boolean>>;
}

interface CollectionsConnectionLossState {
  readonly connectionFailureVersionRef: LockedReferenceObject<number>;
  readonly connectionLostReason: ApiTypes.ConnectionReason | undefined;
  readonly markDisconnected: (reason: unknown) => void;
  readonly setConnectionLostReason: Dispatch<
    SetStateAction<ApiTypes.ConnectionReason | undefined>
  >;
}

type CollectionsConnectionState = CollectionsConnectionDataState &
  CollectionsConnectionLossState;

interface InitialCollectionsLoadOptions {
  readonly applyCollectionsLoad: CollectionsLoadHandler;
  readonly connectionFailureVersionRef: LockedReferenceObject<number>;
  readonly setLoadingCollections: Dispatch<SetStateAction<boolean>>;
}

interface CollectionsLoaderState {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
  readonly connectionLostReason: ApiTypes.ConnectionReason | undefined;
  readonly loadingCollections: boolean;
  readonly markDisconnected: (reason: unknown) => void;
  readonly refreshCollections: () => Promise<void>;
  readonly setCollections: Dispatch<
    SetStateAction<readonly DomainTypes.Collection[]>
  >;
}

const {
    buildCollectionsLoaderState,
    createApplyCollectionsLoad,
    createRefreshCollections,
    startInitialCollectionsLoad,
  } = collectionsLoaderHelpersModule,
  { isConnectionReason, subscribeConnectionFailure } = connectionModule,
  isGoneConnectionReason = function isGoneConnectionReason(
    reason: unknown,
  ): reason is ApiTypes.ConnectionReason {
    return (
      isConnectionReason(reason) &&
      (reason === "server" || reason === "database")
    );
  },
  // Why the last load failed, in the shell's connection vocabulary ('server',
  // 'database', 'generic'). The shell reads its connection state from this load
  // Instead of running a separate health probe before the first paint.
  useCollectionsDataState =
    function useCollectionsDataState(): CollectionsConnectionDataState {
      const [collections, setCollections] = useState<
          readonly DomainTypes.Collection[]
        >([]),
        [loadingCollections, setLoadingCollections] = useState(true),
        [collectionsError, setCollectionsError] = useState(""),
        [collectionsErrorReason, setCollectionsErrorReason] = useState<
          ApiTypes.ConnectionReason | undefined
        >();
      return {
        collections,
        collectionsError,
        collectionsErrorReason,
        loadingCollections,
        setCollections,
        setCollectionsError,
        setCollectionsErrorReason,
        setLoadingCollections,
      };
    },
  // A connection failure reported by a screen's load after boot. Unlike
  // `collectionsErrorReason` it is not tied to this provider's own load, so a
  // Dead server on a route change reaches the same card as a dead server at
  // Boot. Only server/database failures qualify; everything else stays with
  // The screen that failed. Each reported failure outranks an older in-flight
  // Load's success: only a load started after the last failure may clear it.
  useCollectionsConnectionLossState =
    function useCollectionsConnectionLossState(): CollectionsConnectionLossState {
      const [connectionLostReason, setConnectionLostReason] = useState<
          ApiTypes.ConnectionReason | undefined
        >(),
        connectionFailureVersionReference = useRef(0),
        markDisconnected = function markDisconnected(reason: unknown): void {
          if (!isGoneConnectionReason(reason)) {
            return;
          }

          connectionFailureVersionReference.current += 1;
          setConnectionLostReason(reason);
        };
      return {
        connectionFailureVersionRef: connectionFailureVersionReference,
        connectionLostReason,
        markDisconnected,
        setConnectionLostReason,
      };
    },
  useCollectionsConnectionState =
    function useCollectionsConnectionState(): CollectionsConnectionState {
      const dataState = useCollectionsDataState(),
        lossState = useCollectionsConnectionLossState();
      return { ...dataState, ...lossState };
    },
  useLatestApplyReference = function useLatestApplyReference(
    applyCollectionsLoad: CollectionsLoadHandler,
  ): LoadHandlerReference {
    const reference = useRef(applyCollectionsLoad);
    useEffect(() => {
      reference.current = applyCollectionsLoad;
    });
    return reference;
  },
  useInitialCollectionsRequest = function useInitialCollectionsRequest(
    options: Readonly<InitialCollectionsLoadOptions>,
    applyReference: LoadHandlerReference,
  ): void {
    const { connectionFailureVersionRef, setLoadingCollections } = options;
    useEffect(() => {
      let isActive = true;
      const context = { connectionFailureVersionRef, setLoadingCollections };
      startInitialCollectionsLoad(applyReference, context, () => isActive);
      return (): void => {
        isActive = false;
      };
    }, [applyReference, connectionFailureVersionRef, setLoadingCollections]);
  },
  useInitialCollectionsLoad = function useInitialCollectionsLoad(
    options: Readonly<InitialCollectionsLoadOptions>,
  ): void {
    const applyReference = useLatestApplyReference(
      options.applyCollectionsLoad,
    );
    useInitialCollectionsRequest(options, applyReference);
  },
  useCollectionsLoaderEffects = function useCollectionsLoaderEffects(
    connectionState: Readonly<CollectionsConnectionState>,
    applyCollectionsLoad: CollectionsLoadHandler,
  ): void {
    useInitialCollectionsLoad({
      applyCollectionsLoad,
      connectionFailureVersionRef: connectionState.connectionFailureVersionRef,
      setLoadingCollections: connectionState.setLoadingCollections,
    });

    // A screen's load can discover the server or database is gone, so the shell
    // Listens where loads report instead of each parent handing it up.
    useEffect(
      () => subscribeConnectionFailure(connectionState.markDisconnected),
      [connectionState.markDisconnected],
    );
  },
  useCollectionsLoader =
    function useCollectionsLoader(): CollectionsLoaderState {
      const connectionState = useCollectionsConnectionState(),
        applyCollectionsLoad = createApplyCollectionsLoad(connectionState),
        refreshCollections = createRefreshCollections(
          connectionState,
          applyCollectionsLoad,
        );
      useCollectionsLoaderEffects(connectionState, applyCollectionsLoad);

      return buildCollectionsLoaderState(connectionState, refreshCollections);
    },
  collectionsLoaderModule = {
    useCollectionsLoader,
  };

export default collectionsLoaderModule;
