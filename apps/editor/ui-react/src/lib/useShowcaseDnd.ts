import { useCallback, useState } from "react";
import type { RefObject } from "react";
import { findNodeById, isDragState } from "./showcaseScreen";
import type { DragState } from "./showcaseScreen";
import { appendPositionFor } from "./showcaseTree";
import type { ShowcaseNode } from "../types/domain";
import { chooseLazy } from "./chooseLazy";

interface UseShowcaseDndOptions {
  nodesRef: RefObject<ShowcaseNode[]>;
  onMoveNode: (
    sourceId: number,
    parentId: number | null,
    position: number,
  ) => Promise<boolean> | void;
}

// Drag state for the canvas. The grids own the move itself; this hook keeps
// The one snapshot the outcome line and the ancestor rail read, and resolves
// The rail's drop into an append at the chosen level.
export const useShowcaseDnd = function useShowcaseDnd({
  nodesRef,
  onMoveNode,
}: UseShowcaseDndOptions) {
  const [dragState, setDragState] = useState<DragState | null>(null);
  {
    const handleDragState = useCallback((next: unknown) => {
      let value;
      if (isDragState(next)) {
        value = next;
      } else {
        value = null;
      }
      setDragState(value);
    }, []);

    // The ancestor rail's drop: append to the chosen level, which is the only
    // Outdent gesture when the target level's cards are not on screen.
    let handleDropAtLevel = function handleDropAtLevel(levelId: number | null) {
      if (dragState?.sourceId == null) {
        return;
      }

      const level = chooseLazy(
          levelId == null,
          () => null,
          () => findNodeById(nodesRef.current, levelId),
        ),
        siblings = chooseLazy(
          levelId == null,
          () => nodesRef.current,
          () => level?.children ?? [],
        ),
        position = appendPositionFor(siblings, dragState.sourceId),
        { sourceId } = dragState;

      setDragState(null);
      void onMoveNode(sourceId, levelId, position);
    };

    return { dragState, handleDragState, handleDropAtLevel };
  }
};
