"use no memo";

import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import type PendingCollection from "./collection-pending-types";
import apiModule from "./api";

type PendingCollectionSetter = Dispatch<
  SetStateAction<PendingCollection | undefined>
>;
type StagePendingCollection = (next?: PendingCollection) => void;
type ApplyCollectionRow = (
  updatedCollection: DomainTypes.Collection | undefined,
) => void;
type PendingCollectionReference = LockedReferenceObject<
  PendingCollection | undefined
>;

interface PendingCollectionDraftActions {
  readonly beginPendingCollection: () => void;
  readonly discardPendingCollection: () => boolean;
  readonly stagePendingCollection: StagePendingCollection;
  readonly updatePendingCollectionName: (name: string) => void;
}

interface PendingCollectionDraftResult extends PendingCollectionDraftActions {
  readonly pendingCollection: PendingCollection | undefined;
}

interface PendingCollectionResult {
  readonly beginPendingCollection: () => void;
  readonly discardPendingCollection: () => boolean;
  readonly handleCreateCollection: (
    name?: string,
  ) => Promise<DomainTypes.Collection>;
  readonly pendingCollection: PendingCollection | undefined;
  readonly updatePendingCollectionName: (name: string) => void;
}

const { createCollection } = apiModule,
  beginPendingCollectionValue = function beginPendingCollectionValue(
    reference: PendingCollectionReference,
    stage: StagePendingCollection,
  ): void {
    if (!reference.current) {
      stage({ id: "new", name: "Collection" });
    }
  },
  updatePendingCollectionNameValue = function updatePendingCollectionNameValue(
    reference: PendingCollectionReference,
    stage: StagePendingCollection,
    name: string,
  ): void {
    if (reference.current) {
      stage({
        ...reference.current,
        name,
      });
    }
  },
  doesDiscardPendingCollectionValue =
    function doesDiscardPendingCollectionValue(
      reference: PendingCollectionReference,
      stage: StagePendingCollection,
    ): boolean {
      if (!reference.current) {
        return false;
      }

      stage();
      return true;
    },
  usePendingCollectionStage = function usePendingCollectionStage(
    reference: PendingCollectionReference,
    setPendingCollection: PendingCollectionSetter,
  ): StagePendingCollection {
    return function stagePendingCollection(next?: PendingCollection): void {
      Reflect.set(reference, "current", next);
      setPendingCollection(next);
    };
  },
  usePendingCollectionActions = function usePendingCollectionActions(
    reference: PendingCollectionReference,
    setPendingCollection: PendingCollectionSetter,
  ): PendingCollectionDraftActions {
    const stage = usePendingCollectionStage(reference, setPendingCollection);
    return {
      beginPendingCollection: (): void => {
        beginPendingCollectionValue(reference, stage);
      },
      discardPendingCollection: (): boolean =>
        doesDiscardPendingCollectionValue(reference, stage),
      stagePendingCollection: stage,
      updatePendingCollectionName: (name): void => {
        updatePendingCollectionNameValue(reference, stage, name);
      },
    };
  },
  // A not-yet-saved collection started from `+ New collection`. It renders as
  // A draft row in the sidebar and an empty edit canvas; Save POSTs it, while
  // Cancel or leaving the `new` route discards it without a request.
  usePendingCollectionDraft =
    function usePendingCollectionDraft(): PendingCollectionDraftResult {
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
        ),
        actions = usePendingCollectionActions(
          pendingCollectionReference,
          setPendingCollection,
        );
      return { ...actions, pendingCollection };
    },
  createHandleCreateCollection = function createHandleCreateCollection(
    applyCollectionRow: ApplyCollectionRow,
    stagePendingCollection: StagePendingCollection,
  ): (name?: string) => Promise<DomainTypes.Collection> {
    return async function handleCreateCollection(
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
  },
  usePendingCollection = function usePendingCollection(
    applyCollectionRow: ApplyCollectionRow,
  ): PendingCollectionResult {
    const draft = usePendingCollectionDraft(),
      handleCreateCollection = createHandleCreateCollection(
        applyCollectionRow,
        draft.stagePendingCollection,
      );
    return {
      beginPendingCollection: draft.beginPendingCollection,
      discardPendingCollection: draft.discardPendingCollection,
      handleCreateCollection,
      pendingCollection: draft.pendingCollection,
      updatePendingCollectionName: draft.updatePendingCollectionName,
    };
  },
  collectionsPendingModule = {
    usePendingCollection,
  };

export default collectionsPendingModule;
