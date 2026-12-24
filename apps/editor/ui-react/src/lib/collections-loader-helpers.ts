import type { Dispatch, SetStateAction } from "react";
import type ApiTypes from "../types/api";
import type CollectionsLoaderTypes from "./collections-loader-types";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

type CollectionsLoad = CollectionsLoaderTypes["CollectionsLoad"];
type CollectionsLoadHandler = CollectionsLoaderTypes["CollectionsLoadHandler"];
type CollectionsConnectionState =
  CollectionsLoaderTypes["CollectionsConnectionState"];
type CollectionsLoaderState = CollectionsLoaderTypes["CollectionsLoaderState"];

interface InitialLoadContext {
  readonly connectionFailureVersionRef: LockedReferenceObject<number>;
  readonly setLoadingCollections: Dispatch<SetStateAction<boolean>>;
}

const { getCollections } = apiModule,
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
  applyLoadedCollections = function applyLoadedCollections(
    collections: readonly DomainTypes.Collection[],
    failureVersion: number,
    connectionState: Readonly<CollectionsConnectionState>,
  ): void {
    connectionState.setCollections(collections);
    // A load that lands proves the connection is back unless a newer
    // Failure arrived while this request was in flight.
    if (
      connectionState.connectionFailureVersionRef.current === failureVersion
    ) {
      connectionState.setConnectionLostReason(undefined);
    }
  },
  applyFailedCollections = function applyFailedCollections(
    error: unknown,
    connectionState: Readonly<CollectionsConnectionState>,
  ): void {
    const reason = collectionErrorReason(error);
    connectionState.setCollectionsError(collectionErrorMessage(error));
    connectionState.setCollectionsErrorReason(reason);
    connectionState.markDisconnected(reason);
  },
  createApplyCollectionsLoad = function createApplyCollectionsLoad(
    connectionState: Readonly<CollectionsConnectionState>,
  ): CollectionsLoadHandler {
    return function applyCollectionsLoad(
      result: CollectionsLoad,
      failureVersion: number,
    ): void {
      if (result.ok) {
        applyLoadedCollections(
          result.collections,
          failureVersion,
          connectionState,
        );
        return;
      }
      applyFailedCollections(result.error, connectionState);
    };
  },
  loadCollections = async function loadCollections(
    connectionState: Readonly<CollectionsConnectionState>,
    applyCollectionsLoad: CollectionsLoadHandler,
  ): Promise<void> {
    const failureVersion = connectionState.connectionFailureVersionRef.current,
      result = await requestCollections();
    applyCollectionsLoad(result, failureVersion);
    connectionState.setLoadingCollections(false);
  },
  refreshCollectionsNow = async function refreshCollectionsNow(
    connectionState: Readonly<CollectionsConnectionState>,
    applyCollectionsLoad: CollectionsLoadHandler,
  ): Promise<void> {
    connectionState.setLoadingCollections(true);
    connectionState.setCollectionsError("");
    connectionState.setCollectionsErrorReason(undefined);
    await loadCollections(connectionState, applyCollectionsLoad);
  },
  createRefreshCollections = function createRefreshCollections(
    connectionState: Readonly<CollectionsConnectionState>,
    applyCollectionsLoad: CollectionsLoadHandler,
  ): () => Promise<void> {
    return async function refreshCollections(): Promise<void> {
      await refreshCollectionsNow(connectionState, applyCollectionsLoad);
    };
  },
  buildCollectionsLoaderState = function buildCollectionsLoaderState(
    connectionState: Readonly<CollectionsConnectionState>,
    refreshCollections: () => Promise<void>,
  ): CollectionsLoaderState {
    return {
      collections: connectionState.collections,
      collectionsError: connectionState.collectionsError,
      collectionsErrorReason: connectionState.collectionsErrorReason,
      connectionLostReason: connectionState.connectionLostReason,
      loadingCollections: connectionState.loadingCollections,
      markDisconnected: connectionState.markDisconnected,
      refreshCollections,
      setCollections: connectionState.setCollections,
    };
  },
  startInitialCollectionsLoad = function startInitialCollectionsLoad(
    applyReference: LockedReferenceObject<CollectionsLoadHandler>,
    context: Readonly<InitialLoadContext>,
    isActive: () => boolean,
  ): void {
    const failureVersion = context.connectionFailureVersionRef.current;
    void requestCollections().then((result) => {
      if (!isActive()) {
        return;
      }

      applyReference.current(result, failureVersion);
      context.setLoadingCollections(false);
    });
  },
  collectionsLoaderHelpersModule = {
    buildCollectionsLoaderState,
    createApplyCollectionsLoad,
    createRefreshCollections,
    startInitialCollectionsLoad,
  };

export default collectionsLoaderHelpersModule;
