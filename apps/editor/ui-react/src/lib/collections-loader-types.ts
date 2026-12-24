import type { Dispatch, SetStateAction } from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";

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

export default interface CollectionsLoaderTypes {
  readonly CollectionsConnectionDataState: CollectionsConnectionDataState;
  readonly CollectionsConnectionLossState: CollectionsConnectionLossState;
  readonly CollectionsConnectionState: CollectionsConnectionState;
  readonly CollectionsLoad: CollectionsLoad;
  readonly CollectionsLoaderState: CollectionsLoaderState;
  readonly CollectionsLoadHandler: CollectionsLoadHandler;
}
