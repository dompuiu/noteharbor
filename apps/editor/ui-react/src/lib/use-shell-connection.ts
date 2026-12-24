import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import collectionsModule from "./collections";
import shellConnectionHelpersModule from "./shell-connection-helpers";
import showcasesModule from "./showcases";
import { useLocation } from "react-router-dom";

interface ShellConnectionResult {
  readonly checkingConnection: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly disconnectedReason: ApiTypes.ConnectionReason | undefined;
  readonly handleRetry: () => Promise<void>;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly pageFocusRef: LockedReferenceObject<LockedHTMLSpanElement | null>;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly showcasesError: string;
}

type ShellCollectionsContext = ReturnType<typeof useCollections>;

interface ShellConnectionEnvironment {
  readonly collectionsApi: ShellCollectionsContext;
  readonly location: { readonly pathname: string };
  readonly pageFocusReference: LockedReferenceObject<LockedHTMLSpanElement | null>;
  readonly showcasesApi: ReturnType<typeof useShowcases>;
}

interface ShellRetryReasonState {
  readonly retryReason: ApiTypes.ConnectionReason | undefined;
  readonly setRetryReason: Dispatch<
    SetStateAction<ApiTypes.ConnectionReason | undefined>
  >;
}

interface ShellDisconnectedStatus {
  readonly disconnectedReason: ApiTypes.ConnectionReason | undefined;
  readonly disconnectedReference: LockedReferenceObject<
    ApiTypes.ConnectionReason | undefined
  >;
}

interface ShellRetryControls {
  readonly checkingConnection: boolean;
  readonly handleRetry: () => Promise<void>;
}

const { useCollections } = collectionsModule,
  { useShowcases } = showcasesModule,
  { probeShellConnection, resolveLoadReason, runConnectionRetry } =
    shellConnectionHelpersModule,
  useShellConnectionEnvironment =
    function useShellConnectionEnvironment(): ShellConnectionEnvironment {
      const collectionsApi = useCollections(),
        showcasesApi = useShowcases(),
        location = useLocation(),
        pageFocusReference = useRef<LockedHTMLSpanElement | null>(null);
      return {
        collectionsApi,
        location,
        pageFocusReference,
        showcasesApi,
      };
    },
  useRetryReasonState = function useRetryReasonState(
    collectionsApi: ShellCollectionsContext,
  ): ShellRetryReasonState {
    const [retryReason, setRetryReason] = useState<
      ApiTypes.ConnectionReason | undefined
    >();
    if (
      retryReason !== undefined &&
      !collectionsApi.collectionsError &&
      !collectionsApi.loadingCollections
    ) {
      setRetryReason(undefined);
    }
    return { retryReason, setRetryReason };
  },
  useDisconnectedStatus = function useDisconnectedStatus(
    environment: ShellConnectionEnvironment,
    retryReasonState: ShellRetryReasonState,
  ): ShellDisconnectedStatus {
    const disconnectedReason =
        retryReasonState.retryReason ??
        resolveLoadReason(environment.collectionsApi) ??
        environment.collectionsApi.connectionLostReason,
      disconnectedReference = useRef<ApiTypes.ConnectionReason | undefined>(
        disconnectedReason,
      );
    useLayoutEffect(() => {
      Reflect.set(disconnectedReference, "current", disconnectedReason);
    }, [disconnectedReason, disconnectedReference]);
    return { disconnectedReason, disconnectedReference };
  },
  useShellRetryControls = function useShellRetryControls(
    environment: ShellConnectionEnvironment,
    retryReasonState: ShellRetryReasonState,
  ): ShellRetryControls {
    const [checkingConnection, setCheckingConnection] = useState(false);
    return {
      checkingConnection,
      handleRetry: runConnectionRetry.bind(
        undefined,
        setCheckingConnection,
        retryReasonState.setRetryReason,
        environment.collectionsApi.refreshCollections,
      ),
    };
  },
  probeEnvironmentConnection = async function probeEnvironmentConnection(
    environment: ShellConnectionEnvironment,
    disconnected: ShellDisconnectedStatus,
  ): Promise<void> {
    await probeShellConnection(
      disconnected.disconnectedReference,
      environment.collectionsApi.refreshCollections,
      environment.collectionsApi.markDisconnected,
    );
  },
  usePathnameChangeProbe = function usePathnameChangeProbe(
    environment: ShellConnectionEnvironment,
    disconnected: ShellDisconnectedStatus,
  ): void {
    const probeConnection = useEffectEvent(async (): Promise<void> => {
        await probeEnvironmentConnection(environment, disconnected);
      }),
      previousPathReference = useRef(environment.location.pathname);
    useEffect(() => {
      if (previousPathReference.current === environment.location.pathname) {
        return;
      }
      previousPathReference.current = environment.location.pathname;
      void probeConnection();
    }, [environment.location.pathname, previousPathReference]);
  },
  useWindowFocusProbe = function useWindowFocusProbe(
    environment: ShellConnectionEnvironment,
    disconnected: ShellDisconnectedStatus,
  ): void {
    const probeConnection = useEffectEvent(async (): Promise<void> => {
      await probeEnvironmentConnection(environment, disconnected);
    });
    useEffect(() => {
      const handleWindowFocus = function handleWindowFocus(): void {
        void probeConnection();
      };
      window.addEventListener("focus", handleWindowFocus);
      return (): void => {
        window.removeEventListener("focus", handleWindowFocus);
      };
    }, []);
  },
  useShellConnectionProbes = function useShellConnectionProbes(
    environment: ShellConnectionEnvironment,
    disconnected: ShellDisconnectedStatus,
  ): void {
    usePathnameChangeProbe(environment, disconnected);
    useWindowFocusProbe(environment, disconnected);
  },
  buildShellConnectionResult = function buildShellConnectionResult(
    disconnected: ShellDisconnectedStatus,
    environment: ShellConnectionEnvironment,
    retryControls: ShellRetryControls,
  ): ShellConnectionResult {
    const { collectionsApi, pageFocusReference, showcasesApi } = environment;
    return {
      checkingConnection: retryControls.checkingConnection,
      collections: collectionsApi.collections,
      collectionsError: collectionsApi.collectionsError,
      disconnectedReason: disconnected.disconnectedReason,
      handleRetry: retryControls.handleRetry,
      loadingCollections: collectionsApi.loadingCollections,
      loadingShowcases: showcasesApi.loadingShowcases,
      pageFocusRef: pageFocusReference,
      showcases: showcasesApi.showcases,
      showcasesError: showcasesApi.showcasesError,
    };
  },
  useShellConnection = function useShellConnection(): ShellConnectionResult {
    const environment = useShellConnectionEnvironment(),
      retryReasonState = useRetryReasonState(environment.collectionsApi),
      disconnected = useDisconnectedStatus(environment, retryReasonState),
      retryControls = useShellRetryControls(environment, retryReasonState);
    useShellConnectionProbes(environment, disconnected);
    return buildShellConnectionResult(disconnected, environment, retryControls);
  };

export default useShellConnection;
