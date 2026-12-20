import { useCallback, useState } from "react";
import type { DragState } from "./showcase-screen";
import type { RefObject } from "react";
import type { ShowcaseNode } from "../types/domain";
import chooseLazy from "./choose-lazy";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

let { findNodeById, isDragState } = showcaseScreenModule,
  { appendPositionFor } = showcaseTreeModule;

interface UseShowcaseDndOptions {
  nodesRef: RefObject<ShowcaseNode[]>;
  onMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | void;
}

// Drag state for the canvas. The grids own the move itself; this hook keeps
// The one snapshot the outcome line and the ancestor rail read, and resolves
// The rail's drop into an append at the chosen level.
const useShowcaseDnd = function useShowcaseDnd({
  nodesRef,
  onMoveNode,
}: UseShowcaseDndOptions) {
  const [dragState, setDragState] = useState<DragState | undefined>(undefined);
  {
    const handleDragState = useCallback((next: unknown) => {
      let value;
      if (isDragState(next)) {
        value = next;
      } else {
        value = undefined;
      }
      setDragState(value);
    }, []);

    // The ancestor rail's drop: append to the chosen level, which is the only
    // Outdent gesture when the target level's cards are not on screen.
    let handleDropAtLevel = function handleDropAtLevel(
      levelId: number | undefined,
    ) {
      if (dragState?.sourceId == undefined) {
        return;
      }

      const level = chooseLazy(
          levelId == undefined,
          () => undefined,
          () => findNodeById(nodesRef.current, levelId),
        ),
        siblings = chooseLazy(
          levelId == undefined,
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
