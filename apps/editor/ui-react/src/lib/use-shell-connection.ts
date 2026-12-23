import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import chooseLazy from "./choose-lazy";
import collectionsModule from "./collections";
import showcasesModule from "./showcases";
import { useLocation } from "react-router-dom";

const { useCollections } = collectionsModule,
  { useShowcases } = showcasesModule,
  { getHealth } = apiModule,
  useShellConnection = function useShellConnection(): {
    checkingConnection: boolean;
    collections: readonly DomainTypes.Collection[];
    collectionsError: string;
    disconnectedReason: ApiTypes.ConnectionReason | undefined;
    handleRetry: () => Promise<void>;
    loadingCollections: boolean;
    loadingShowcases: boolean;
    pageFocusRef: RefObject<HTMLSpanElement | null>;
    showcases: readonly DomainTypes.Showcase[];
    showcasesError: string;
  } {
    const collectionsApi = useCollections(),
      {
        collections,
        collectionsError,
        collectionsErrorReason,
        connectionLostReason,
        loadingCollections,
        markDisconnected,
        refreshCollections,
      } = collectionsApi,
      showcasesApi = useShowcases(),
      { showcases, showcasesError, loadingShowcases } = showcasesApi,
      location = useLocation(),
      // The connection state is read from the collections load the provider already
      // Performs on mount, so no health probe sits in front of the first paint.
      // A failed manual retry can pin its own reason until the next successful load.
      [retryReason, setRetryReason] = useState<
        ApiTypes.ConnectionReason | undefined
      >(),
      [checkingConnection, setCheckingConnection] = useState(false),
      // The sidebar's Escape/Tab-out hands focus here, so it lands inside the page
      // Rather than on <body>. Inert and visually hidden; Tab skips past it.
      pageFocusReference = useRef<HTMLSpanElement | null>(null),
      // A pinned retry reason is the most recent check, so it wins over the reason
      // Recorded by the collections load; a connection failure reported after boot
      // Fills in when the load itself succeeded.
      loadReason = chooseLazy(
        collectionsError,
        () => collectionsErrorReason ?? "generic",
        (): undefined => {},
      ),
      disconnectedReason = retryReason ?? loadReason ?? connectionLostReason,
      // Route changes and regaining focus are the two cheap moments to ask
      // /api/health whether the server is still there; neither polls it. The ref
      // Lets the probe read the latest card without resubscribing the listener.
      disconnectedReference = useRef<ApiTypes.ConnectionReason | null>(
        disconnectedReason,
      ),
      retry = async function retry(): Promise<void> {
        const result = await getHealth();

        if (!result.connected) {
          setRetryReason(result.reason);
          return;
        }

        setRetryReason(undefined);
        await refreshCollections();
      };

    useLayoutEffect(() => {
      disconnectedReference.current = disconnectedReason;
    }, [disconnectedReason]);

    {
      const previousPathReference = useRef(location.pathname),
        probeConnection = useEffectEvent(async () => {
          const result = await getHealth();

          if (result.connected) {
            // Only a shell already showing a failure reloads: a healthy shell must
            // Not refetch, or every navigation would blank the table twice.
            if (disconnectedReference.current) {
              await refreshCollections();
            }
            return;
          }

          markDisconnected(result.reason);
        }),
        handleRetry = async function handleRetry(): Promise<void> {
          setCheckingConnection(true);

          try {
            await retry();
          } finally {
            setCheckingConnection(false);
          }
        };

      useEffect(() => {
        if (previousPathReference.current === location.pathname) {
          return;
        }

        previousPathReference.current = location.pathname;
        void probeConnection();
      }, [location.pathname]);

      useEffect(() => {
        const handleWindowFocus = function handleWindowFocus(): void {
          void probeConnection();
        };

        window.addEventListener("focus", handleWindowFocus);
        return (): void => {
          window.removeEventListener("focus", handleWindowFocus);
        };
      }, []);

      // A failed retry pins its reason; a collections load that later succeeds
      // Proves the connection is back, so drop the pin.
      if (
        retryReason !== undefined &&
        !collectionsError &&
        !loadingCollections
      ) {
        setRetryReason(undefined);
      }

      return {
        checkingConnection,
        collections,
        collectionsError,
        disconnectedReason,
        handleRetry,
        loadingCollections,
        loadingShowcases,
        pageFocusRef: pageFocusReference,
        showcases,
        showcasesError,
      };
    }
  };

export default useShellConnection;
