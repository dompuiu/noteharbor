import { useEffect, useState } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import type ShowcaseReorderController from "./showcase-reorder-controller";
import createDragHandlers from "./showcase-reorder-drag";
import createDrawerHandlers from "./showcase-reorder-drawer";
import createDropHandlers from "./showcase-reorder-drop";
import useShowcaseReorderReferences from "./showcase-reorder-references";

type ReorderDropTarget = NonNullable<ShowcaseReorderContext["dropTarget"]>;
type ReorderDrawerTarget = NonNullable<ShowcaseReorderContext["drawerTarget"]>;

interface ShowcaseDragState {
  readonly sourceId: number | undefined;
  readonly target: ReorderDropTarget | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly springId: number | undefined;
}

// Drag state for one level. HTML5 `draggable`, `dataTransfer`, and the order
// Targets mirror the old reorder hook; a container's middle adds a spring that
// Opens its children as precise drop rows, and the owner applies the move.
const useShowcaseReorder = function useShowcaseReorder({
  nodes,
  onDragState,
  onReorder,
  onMove,
}: {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly onDragState?: (state?: ShowcaseDragState) => void;
  readonly onReorder?: (orderedIds: readonly number[]) => void;
  readonly onMove?: (sourceId: number, parentId: number, index: number) => void;
}): ShowcaseReorderController {
  const [draggedId, setDraggedId] = useState<number | undefined>(),
    [dropTarget, setDropTarget] = useState<ReorderDropTarget | undefined>(),
    [drawerId, setDrawerId] = useState<number | undefined>(),
    [springId, setSpringId] = useState<number | undefined>(),
    [drawerTarget, setDrawerTarget] = useState<
      ReorderDrawerTarget | undefined
    >(),
    { clearSpring, clearSpringForNode, getLatestNodes, startSpring } =
      useShowcaseReorderReferences({
        nodes,
        onDragState,
        setDrawerId,
        setDrawerTarget,
        setSpringId,
        springId,
      });

  // The screen owns the ancestor rail and the outcome line; one small snapshot
  // Is enough for both, and idle grids stay silent.
  useEffect(() => {
    onDragState?.({
      drawerId,
      drawerTarget,
      sourceId: draggedId,
      springId,
      target: dropTarget,
    });
  }, [draggedId, dropTarget, drawerId, drawerTarget, springId, onDragState]);

  {
    const clear = function clear(): void {
        clearSpring();
        setDraggedId(undefined);
        setDropTarget(undefined);
        setDrawerId(undefined);
        setDrawerTarget(undefined);
      },
      clearDropTarget = function clearDropTarget(): void {
        setDropTarget((): undefined => {});
      },
      context: ShowcaseReorderContext = {
        clear,
        clearDropTarget,
        clearSpring,
        clearSpringForNode,
        draggedId,
        drawerId,
        drawerTarget,
        dropTarget,
        getLatestNodes,
        onMove,
        onReorder,
        setDraggedId,
        setDrawerId,
        setDrawerTarget,
        setDropTarget,
        springId,
        startSpring,
      },
      dragHandlers = createDragHandlers(context),
      dropHandlers = createDropHandlers(context),
      drawerHandlers = createDrawerHandlers(context);

    // Escape steps out one layer at a time: the open drawer first (the drag goes
    // On), then the drag itself. The browser still ends the native drag, but
    // Nothing is left armed in the canvas.
    useEffect(() => {
      const handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();

        if (drawerId !== undefined) {
          setDrawerId(undefined);
          setDrawerTarget(undefined);
          setDropTarget(undefined);
          return;
        }

        clear();
      };

      if (draggedId !== undefined) {
        addEventListener("keydown", handleKeyDown);
      }
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
    }, [draggedId, drawerId]);

    return {
      clear,
      draggedId,
      drawerId,
      drawerTarget,
      dropTarget,
      handleDragLeave: dragHandlers.handleDragLeave,
      handleDragOver: dragHandlers.handleDragOver,
      handleDragStart: dragHandlers.handleDragStart,
      handleDrawerDragOver: drawerHandlers.handleDrawerDragOver,
      handleDrawerDrop: dropHandlers.handleDrawerDrop,
      handleDrawerIntoDragOver: drawerHandlers.handleDrawerIntoDragOver,
      handleDrawerIntoDrop: dropHandlers.handleDrawerIntoDrop,
      handleDrawerSurfaceDragOver: drawerHandlers.handleDrawerSurfaceDragOver,
      handleDrawerSurfaceDrop: dropHandlers.handleDrawerSurfaceDrop,
      handleDrop: dropHandlers.handleDrop,
      springId,
    };
  }
};

export default useShowcaseReorder;
