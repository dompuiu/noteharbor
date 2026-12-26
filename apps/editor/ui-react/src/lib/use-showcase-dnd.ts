import { type Dispatch, type SetStateAction, useState } from "react";
import showcaseScreenModule, { type DragState } from "./showcase-screen";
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

interface ShowcaseDndResult {
  readonly dragState: DragState | undefined;
  readonly handleDragState: (next: unknown) => void;
  readonly handleDropAtLevel: (levelId: number | undefined) => void;
}

// Drag state for the canvas. The grids own the move itself; this hook keeps
// The one snapshot the outcome line and the ancestor rail read, and resolves
// The rail's drop into an append at the chosen level.
const { findNodeById, isDragState } = showcaseScreenModule,
  { appendPositionFor } = showcaseTreeModule,
  resolveDragState = function resolveDragState(
    next: unknown,
  ): DragState | undefined {
    if (isDragState(next)) {
      return next;
    }
    return undefined;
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
  createDropAtLevelHandler = function createDropAtLevelHandler(
    dragState: DragState | undefined,
    options: UseShowcaseDndOptions,
    setDragState: Dispatch<SetStateAction<DragState | undefined>>,
  ): (levelId: number | undefined) => void {
    return function handleDropAtLevel(levelId: number | undefined): void {
      if (dragState?.sourceId === undefined) {
        return;
      }
      const position = appendDropPosition(
        options.nodesRef.current,
        levelId,
        dragState.sourceId,
      );
      setDragState(undefined);
      void options.onMoveNode(dragState.sourceId, levelId, position);
    };
  },
  useShowcaseDnd = function useShowcaseDnd(
    options: UseShowcaseDndOptions,
  ): ShowcaseDndResult {
    const [dragState, setDragState] = useState<DragState | undefined>();
    return {
      dragState,
      handleDragState: (next: unknown): void => {
        setDragState(resolveDragState(next));
      },
      handleDropAtLevel: createDropAtLevelHandler(
        dragState,
        options,
        setDragState,
      ),
    };
  };

export default useShowcaseDnd;
