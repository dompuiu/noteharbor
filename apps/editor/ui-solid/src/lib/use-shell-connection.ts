import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
} from "solid-js";
import type ApiTypes from "../types/api";
import collectionsModule from "./collections";
import shellConnectionHelpersModule from "./shell-connection-helpers";
import { useLocation } from "@solidjs/router";

interface ShellConnectionResult {
  readonly checkingConnection: Accessor<boolean>;
  readonly disconnectedReason: Accessor<ApiTypes.ConnectionReason | undefined>;
  readonly handleRetry: () => Promise<void>;
}

const { useCollections } = collectionsModule,
  { probeShellConnection, resolveLoadReason, runConnectionRetry } =
    shellConnectionHelpersModule,
  subscribeWindowFocus = function subscribeWindowFocus(
    onFocus: () => void,
  ): () => void {
    const handleWindowFocus = function handleWindowFocus(): void {
      onFocus();
    };
    addEventListener("focus", handleWindowFocus);
    return (): void => {
      removeEventListener("focus", handleWindowFocus);
    };
  },
  // eslint-disable-next-line max-lines-per-function -- groups the retry reason and derived disconnect state.
  useShellConnectionState = function useShellConnectionState(
    collectionsApi: ReturnType<typeof useCollections>,
  ): {
    readonly disconnectedReason: Accessor<
      ApiTypes.ConnectionReason | undefined
    >;
    readonly setRetryReason: (
      reason: ApiTypes.ConnectionReason | undefined,
    ) => void;
  } {
    const [retryReason, setRetryReason] = createSignal<
        ApiTypes.ConnectionReason | undefined
      >(),
      disconnectedReason = createMemo(() => {
        const resolvedReason =
          retryReason() ??
          resolveLoadReason({
            collectionsError: collectionsApi.collectionsError,
            collectionsErrorReason: collectionsApi.collectionsErrorReason,
          }) ??
          collectionsApi.connectionLostReason;
        return resolvedReason;
      }),
      setReason = function setReason(
        reason: ApiTypes.ConnectionReason | undefined,
      ): void {
        setRetryReason(reason);
      };
    createEffect(
      () => {
        const isRetryPending =
          retryReason() !== undefined &&
          !collectionsApi.collectionsError &&
          !collectionsApi.loadingCollections;
        return isRetryPending;
      },
      (shouldClear: boolean): void => {
        if (shouldClear) {
          setRetryReason(undefined);
        }
      },
    );
    return { disconnectedReason, setRetryReason: setReason };
  },
  // eslint-disable-next-line max-lines-per-function -- wires the shell's connection probes and retry control.
  useShellConnection = function useShellConnection(): ShellConnectionResult {
    const collectionsApi = useCollections(),
      location = useLocation(),
      { disconnectedReason, setRetryReason } =
        useShellConnectionState(collectionsApi),
      [checkingConnection, setCheckingConnection] = createSignal(false),
      previousPathname: { value?: string } = {},
      probeConnection = async function probeConnection(): Promise<void> {
        await probeShellConnection(
          () => disconnectedReason() !== undefined,
          collectionsApi.refreshCollections,
          collectionsApi.markDisconnected,
        );
      },
      handleRetry = async function handleRetry(): Promise<void> {
        await runConnectionRetry(
          (isChecking: boolean): void => {
            setCheckingConnection(isChecking);
          },
          setRetryReason,
          collectionsApi.refreshCollections,
        );
      };

    createEffect(
      () => location.pathname,
      (pathname: string): void => {
        if (
          previousPathname.value !== undefined &&
          previousPathname.value !== pathname
        ) {
          void probeConnection();
        }
        previousPathname.value = pathname;
      },
    );
    onSettled(() => {
      const cleanup = subscribeWindowFocus(() => {
        void probeConnection();
      });
      return cleanup;
    });

    return { checkingConnection, disconnectedReason, handleRetry };
  };

export default useShellConnection;
