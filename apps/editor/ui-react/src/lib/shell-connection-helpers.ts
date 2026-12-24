import type { Dispatch, SetStateAction } from "react";
import type ApiTypes from "../types/api";
import apiModule from "./api";

interface ShellLoadContext {
  readonly collectionsError: string;
  readonly collectionsErrorReason: ApiTypes.ConnectionReason | undefined;
}

const { getHealth } = apiModule,
  resolveLoadReason = function resolveLoadReason(
    collections: ShellLoadContext,
  ): ApiTypes.ConnectionReason | undefined {
    if (!collections.collectionsError) {
      return undefined;
    }
    return collections.collectionsErrorReason ?? "generic";
  },
  probeShellConnection = async function probeShellConnection(
    disconnectedReference: LockedReferenceObject<
      ApiTypes.ConnectionReason | undefined
    >,
    refreshCollections: () => Promise<void>,
    markDisconnected: (reason: unknown) => void,
  ): Promise<void> {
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
  },
  attemptConnectionRetry = async function attemptConnectionRetry(
    setRetryReason: Dispatch<
      SetStateAction<ApiTypes.ConnectionReason | undefined>
    >,
    refreshCollections: () => Promise<void>,
  ): Promise<void> {
    const result = await getHealth();
    if (!result.connected) {
      setRetryReason(result.reason);
      return;
    }
    setRetryReason(undefined);
    await refreshCollections();
  },
  runConnectionRetry = async function runConnectionRetry(
    setCheckingConnection: Dispatch<SetStateAction<boolean>>,
    setRetryReason: Dispatch<
      SetStateAction<ApiTypes.ConnectionReason | undefined>
    >,
    refreshCollections: () => Promise<void>,
  ): Promise<void> {
    setCheckingConnection(true);
    try {
      await attemptConnectionRetry(setRetryReason, refreshCollections);
    } finally {
      setCheckingConnection(false);
    }
  },
  shellConnectionHelpersModule = {
    probeShellConnection,
    resolveLoadReason,
    runConnectionRetry,
  };

export default shellConnectionHelpersModule;
