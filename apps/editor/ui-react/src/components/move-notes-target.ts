"use no memo";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import apiModule from "../lib/api";

interface UseMoveNotesTargetOptions {
  readonly destinationCollectionId: number | undefined;
  readonly noteIds: readonly number[];
  readonly requestKey: string;
  readonly sameCollection: boolean;
  readonly setError: (message: string) => void;
  readonly setPositionReferenceId: (id: number | undefined) => void;
}

interface MoveTargetState {
  readonly preparedRequestKey: string | undefined;
  readonly setPreparedRequestKey: (key: string | undefined) => void;
  readonly setTargetNotes: (notes: readonly DomainTypes.Note[]) => void;
  readonly targetNotes: readonly DomainTypes.Note[];
  readonly targetRequestReference: LockedReferenceObject<number>;
}

interface MoveTargetRequestContext {
  readonly noteIds: readonly number[];
  readonly requestId: number;
  readonly requestReference: LockedReferenceObject<number>;
  readonly setError: (message: string) => void;
  readonly setTargetNotes: (notes: readonly DomainTypes.Note[]) => void;
}

interface MoveTargetRequestOptions {
  readonly destinationCollectionId: number | undefined;
  readonly noteIds: readonly number[];
  readonly requestReference: LockedReferenceObject<number>;
  readonly sameCollection: boolean;
  readonly setError: (message: string) => void;
  readonly setTargetNotes: (notes: readonly DomainTypes.Note[]) => void;
}

const { getNotes } = apiModule,
  errorMessage = function errorMessage(error: unknown): string {
    if (Error.isError(error)) {
      return error.message;
    }
    return String(error);
  },
  // The Table screen's one way of moving notes to another collection: the bulk
  // Bar and a row's actions menu both open it. It always calls the scoped bulk
  // Endpoint (one note travels as a list of one), so the row menu and the bulk
  // Bar move notes through the same all-or-nothing path.
  firstOtherCollection = function firstOtherCollection(
    collections: readonly DomainTypes.Collection[],
    currentCollectionId: number,
  ): DomainTypes.Collection | undefined {
    return (
      collections.find((collection) => collection.id !== currentCollectionId) ??
      collections.at(0)
    );
  },
  resolveEmptyPositionMessage = function resolveEmptyPositionMessage(
    noteCount: number,
  ): string {
    if (noteCount === 1) {
      return "This note will be the only one in the destination collection.";
    }
    return "These notes will be the only ones in the destination collection.";
  },
  resolveMovedMessage = function resolveMovedMessage(
    noteCount: number,
    collectionName: string,
  ): string {
    if (noteCount === 1) {
      return `Moved to ${collectionName}.`;
    }
    return `Moved ${noteCount} notes to ${collectionName}.`;
  },
  incrementTargetRequest = function incrementTargetRequest(
    reference: LockedReferenceObject<number>,
  ): number {
    const nextRequest = reference.current + 1;
    Reflect.set(reference, "current", nextRequest);
    return nextRequest;
  },
  invalidateTargetRequest = function invalidateTargetRequest(
    reference: LockedReferenceObject<number>,
  ): () => void {
    return function invalidateMoveTargetRequest(): void {
      incrementTargetRequest(reference);
    };
  },
  useMoveNotesTargetState =
    function useMoveNotesTargetState(): MoveTargetState {
      const targetRequestReference = useRef(0),
        [targetNotes, setTargetNotes] = useState<readonly DomainTypes.Note[]>(
          [],
        ),
        [preparedRequestKey, setPreparedRequestKey] = useState<
          string | undefined
        >();
      return {
        preparedRequestKey,
        setPreparedRequestKey,
        setTargetNotes,
        targetNotes,
        targetRequestReference,
      };
    },
  syncMoveTargetRequest = function syncMoveTargetRequest(
    options: UseMoveNotesTargetOptions,
    state: MoveTargetState,
  ): void {
    state.setPreparedRequestKey(options.requestKey);
    options.setPositionReferenceId(undefined);
    options.setError("");
    if (
      options.destinationCollectionId === undefined ||
      options.sameCollection
    ) {
      state.setTargetNotes([]);
    }
  },
  applyMoveTargetNotes = function applyMoveTargetNotes(
    payload: Awaited<ReturnType<typeof getNotes>>,
    context: MoveTargetRequestContext,
  ): void {
    if (context.requestId !== context.requestReference.current) {
      return;
    }
    const movingIds = new Set(context.noteIds);
    context.setTargetNotes(
      payload.notes.filter((note) => !movingIds.has(note.id)),
    );
  },
  loadMoveTargetNotes = async function loadMoveTargetNotes(
    collectionId: number,
    context: MoveTargetRequestContext,
  ): Promise<void> {
    try {
      applyMoveTargetNotes(await getNotes(collectionId), context);
    } catch (fetchError: unknown) {
      if (context.requestId === context.requestReference.current) {
        context.setError(errorMessage(fetchError));
      }
    }
  },
  startMoveTargetRequest = function startMoveTargetRequest(
    options: MoveTargetRequestOptions,
  ): () => void {
    const requestId = incrementTargetRequest(options.requestReference);
    if (
      options.destinationCollectionId === undefined ||
      options.sameCollection
    ) {
      return invalidateTargetRequest(options.requestReference);
    }
    void loadMoveTargetNotes(options.destinationCollectionId, {
      noteIds: options.noteIds,
      requestId,
      requestReference: options.requestReference,
      setError: options.setError,
      setTargetNotes: options.setTargetNotes,
    });
    return invalidateTargetRequest(options.requestReference);
  },
  useMoveNotesTargetSync = function useMoveNotesTargetSync(
    options: UseMoveNotesTargetOptions,
    state: MoveTargetState,
  ): void {
    if (state.preparedRequestKey !== options.requestKey) {
      syncMoveTargetRequest(options, state);
    }
  },
  buildMoveTargetRequestOptions = function buildMoveTargetRequestOptions(
    options: UseMoveNotesTargetOptions,
    state: MoveTargetState,
  ): MoveTargetRequestOptions {
    return {
      destinationCollectionId: options.destinationCollectionId,
      noteIds: options.noteIds,
      requestReference: state.targetRequestReference,
      sameCollection: options.sameCollection,
      setError: options.setError,
      setTargetNotes: state.setTargetNotes,
    };
  },
  startMoveTargetRequestFromOptions =
    function startMoveTargetRequestFromOptions(
      options: UseMoveNotesTargetOptions,
      state: MoveTargetState,
    ): () => void {
      return startMoveTargetRequest(
        buildMoveTargetRequestOptions(options, state),
      );
    },
  useMoveNotesTargetLoad = function useMoveNotesTargetLoad(
    options: UseMoveNotesTargetOptions,
    state: MoveTargetState,
  ): void {
    const startTargetRequest = useEffectEvent(() =>
      startMoveTargetRequestFromOptions(options, state),
    );
    useEffect(
      () => startTargetRequest(),
      [
        options.destinationCollectionId,
        options.noteIds,
        options.sameCollection,
        options.setError,
        state.setTargetNotes,
        state.targetRequestReference,
      ],
    );
  },
  useMoveNotesTarget = function useMoveNotesTarget(
    options: UseMoveNotesTargetOptions,
  ): { readonly targetNotes: readonly DomainTypes.Note[] } {
    const state = useMoveNotesTargetState();
    useMoveNotesTargetSync(options, state);
    useMoveNotesTargetLoad(options, state);
    return { targetNotes: state.targetNotes };
  },
  moveNotesTargetModule = {
    errorMessage,
    firstOtherCollection,
    resolveEmptyPositionMessage,
    resolveMovedMessage,
    useMoveNotesTarget,
  };

export default moveNotesTargetModule;
