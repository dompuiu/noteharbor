import showcaseScreenModule, { type DragState } from "./showcase-screen";
import { useLayoutEffect, useMemo, useReducer, useRef } from "react";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
import showcaseTreeModule from "./showcase-tree";

interface UseShowcaseDndOptions {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly onMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | undefined;
}

interface DragStore {
  readonly getSnapshot: () => DragState | undefined;
  readonly setDragState: (next: DragState | undefined) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

interface ShowcaseDndResult {
  readonly getSnapshot: () => DragState | undefined;
  readonly handleDragState: (next: unknown) => void;
  readonly handleDropAtLevel: (levelId?: number) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

// Drag state for the canvas. The grids own the move itself; this hook keeps
// The one snapshot the outcome line and the ancestor rail read, and resolves
// The rail's drop into an append at the chosen level.
const { findNodeById, isDragState } = showcaseScreenModule,
  { appendPositionFor } = showcaseTreeModule,
  resolveDragState = function resolveDragState(
    next?: unknown,
  ): DragState | undefined {
    if (isDragState(next)) {
      return next;
    }
    return undefined;
  },
  notifyDragListeners = function notifyDragListeners(
    listeners: Readonly<Set<() => void>>,
  ): void {
    for (const listener of listeners) {
      listener();
    }
  },
  createDragStore = function createDragStore(): DragStore {
    let dragState: DragState | undefined = resolveDragState();
    const listeners = new Set<() => void>();
    return {
      getSnapshot: (): DragState | undefined => dragState,
      setDragState: (next): void => {
        if (next === dragState) {
          return;
        }
        dragState = next;
        notifyDragListeners(listeners);
      },
      subscribe: (listener): (() => void) => {
        listeners.add(listener);
        return (): void => {
          listeners.delete(listener);
        };
      },
    };
  },
  appendDropPosition = function appendDropPosition(
    nodes: readonly DomainTypes.ShowcaseNode[],
    levelId: number | undefined,
    sourceId: number,
  ): number {
    const level = chooseLazy(
        levelId === undefined,
        (): undefined => undefined,
        () => findNodeById(nodes, levelId),
      ),
      siblings = chooseLazy(
        levelId === undefined,
        () => nodes,
        () => level?.children ?? [],
      );
    return appendPositionFor(siblings, sourceId);
  },
  // The ancestor rail's drop: append to the chosen level, which is the only
  // Outdent gesture when the target level's cards are not on screen.
  dropAtLevel = function dropAtLevel(
    store: Readonly<DragStore>,
    optionsReference: LockedReferenceObject<UseShowcaseDndOptions>,
    levelId: number | undefined,
  ): void {
    const dragState = store.getSnapshot();
    if (dragState?.sourceId === undefined) {
      return;
    }
    store.setDragState(undefined);
    void optionsReference.current.onMoveNode(
      dragState.sourceId,
      levelId,
      appendDropPosition(
        optionsReference.current.nodesRef.current,
        levelId,
        dragState.sourceId,
      ),
    );
  },
  ignoreDragAction = function ignoreDragAction(state: DragStore): DragStore {
    return state;
  },
  useDragStore = function useDragStore(): DragStore {
    const [store] = useReducer(ignoreDragAction, undefined, createDragStore);
    return store;
  },
  useLatestDndOptions = function useLatestDndOptions(
    options: UseShowcaseDndOptions,
  ): LockedReferenceObject<UseShowcaseDndOptions> {
    const reference = useRef(options);
    useLayoutEffect(() => {
      Reflect.set(reference, "current", options);
    });
    return reference;
  },
  useDragStatePublisher = function useDragStatePublisher(
    store: Readonly<DragStore>,
  ): { readonly handleDragState: (next: unknown) => void } {
    return useMemo(() => {
      const returnValue = {
        handleDragState: (next: unknown): void => {
          store.setDragState(resolveDragState(next));
        },
      };
      return returnValue;
    }, [store]);
  },
  useLevelDropHandler = function useLevelDropHandler(
    store: Readonly<DragStore>,
    optionsReference: LockedReferenceObject<UseShowcaseDndOptions>,
  ): { readonly handleDropAtLevel: (levelId: number | undefined) => void } {
    return useMemo(() => {
      const returnValue = {
        handleDropAtLevel: (levelId: number | undefined): void => {
          dropAtLevel(store, optionsReference, levelId);
        },
      };
      return returnValue;
    }, [optionsReference, store]);
  },
  useShowcaseDnd = function useShowcaseDnd(
    options: UseShowcaseDndOptions,
  ): ShowcaseDndResult {
    const store = useDragStore(),
      optionsReference = useLatestDndOptions(options),
      { handleDragState } = useDragStatePublisher(store),
      { handleDropAtLevel } = useLevelDropHandler(store, optionsReference),
      result = useMemo(() => {
        const returnValue: ShowcaseDndResult = {
          getSnapshot: store.getSnapshot,
          handleDragState,
          handleDropAtLevel,
          subscribe: store.subscribe,
        };
        return returnValue;
      }, [handleDragState, handleDropAtLevel, store]);
    return result;
  };

export default useShowcaseDnd;
