import showcaseScreenModule, { type DragState } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
import showcaseTreeModule from "./showcase-tree";
import { useState } from "react";

interface UseShowcaseDndOptions {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly onMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | undefined;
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
  useShowcaseDnd = function useShowcaseDnd({
    nodesRef,
    onMoveNode,
  }: UseShowcaseDndOptions): {
    dragState: DragState | undefined;
    handleDragState: (next: unknown) => void;
    handleDropAtLevel: (levelId: number | undefined) => void;
  } {
    const [dragState, setDragState] = useState<DragState | undefined>();
    {
      const handleDragState = function handleDragState(next: unknown): void {
          setDragState(resolveDragState(next));
        },
        // The ancestor rail's drop: append to the chosen level, which is the only
        // Outdent gesture when the target level's cards are not on screen.
        handleDropAtLevel = function handleDropAtLevel(
          levelId: number | undefined,
        ): void {
          if (dragState?.sourceId === undefined) {
            return;
          }

          const level = chooseLazy(
              levelId === undefined,
              (): undefined => {},
              () => findNodeById(nodesRef.current, levelId),
            ),
            siblings = chooseLazy(
              levelId === undefined,
              () => nodesRef.current,
              () => level?.children ?? [],
            ),
            position = appendPositionFor(siblings, dragState.sourceId),
            { sourceId } = dragState;

          setDragState(undefined);
          void onMoveNode(sourceId, levelId, position);
        };

      return { dragState, handleDragState, handleDropAtLevel };
    }
  };

export default useShowcaseDnd;
