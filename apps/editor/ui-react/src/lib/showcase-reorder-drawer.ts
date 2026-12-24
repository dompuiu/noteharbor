import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";

interface DrawerHandlers {
  readonly handleDrawerDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerIntoDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    parentId: number,
  ) => void;
  readonly handleDrawerSurfaceDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    _options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
}

interface DrawerDragRequest {
  readonly childId: number;
  readonly children: readonly DomainTypes.ShowcaseNode[];
  readonly event: LockedReactDragEvent<LockedHTMLElement>;
  readonly parentId: number | undefined;
}

interface DrawerDropResult {
  readonly index: number | undefined;
  readonly placement: "before" | "after";
}

interface DrawerRowTargetUpdate {
  readonly childId: number;
  readonly drop: DrawerDropResult;
  readonly parentId: number | undefined;
}

type DrawerDragOverHandler = DrawerHandlers["handleDrawerDragOver"];
type DrawerIntoDragOverHandler = DrawerHandlers["handleDrawerIntoDragOver"];
type DrawerSurfaceDragOverHandler =
  DrawerHandlers["handleDrawerSurfaceDragOver"];

const { autoScroll, drawerRowPlacement, indexForDrop, prepareDrawerRowDrag } =
    showcaseReorderGeometryModule,
  drawerRowDrop = function drawerRowDrop(
    context: ShowcaseReorderContext,
    request: DrawerDragRequest,
  ): DrawerDropResult {
    const rect = request.event.currentTarget.getBoundingClientRect(),
      placement = drawerRowPlacement(request.event, rect);

    return {
      index: indexForDrop({
        children: request.children,
        placement,
        sourceId: context.draggedId,
        targetId: request.childId,
      }),
      placement,
    };
  },
  updateDrawerRowTarget = function updateDrawerRowTarget(
    context: ShowcaseReorderContext,
    update: DrawerRowTargetUpdate,
  ): void {
    context.setDrawerTarget((current) => {
      if (
        current?.childId === update.childId &&
        current.parentId === update.parentId &&
        current.placement === update.drop.placement
      ) {
        return current;
      }
      return {
        childId: update.childId,
        parentId: update.parentId,
        placement: update.drop.placement,
      };
    });
  },
  handleDrawerDragOverAction = function handleDrawerDragOverAction(
    context: ShowcaseReorderContext,
    request: DrawerDragRequest,
  ): void {
    if (context.draggedId === undefined) {
      return;
    }
    autoScroll(request.event);
    prepareDrawerRowDrag(request.event);
    const drop = drawerRowDrop(context, request);

    if (drop.index === undefined) {
      return;
    }
    updateDrawerRowTarget(context, {
      childId: request.childId,
      drop,
      parentId: request.parentId,
    });
  },
  updateDrawerSurfaceTarget = function updateDrawerSurfaceTarget(
    context: ShowcaseReorderContext,
  ): void {
    context.setDrawerTarget((current) => {
      if (
        current !== undefined &&
        current.childId === undefined &&
        current.parentId === context.drawerId &&
        current.placement === "into"
      ) {
        return current;
      }
      return {
        childId: undefined,
        parentId: context.drawerId,
        placement: "into",
      };
    });
  },
  // The drawer's own surface (title, padding, gaps between rows): dropping here
  // Appends to the open grouping, the same promise an early release on the card
  // Makes. Rows stop propagation, so they keep their precise before/after.
  handleDrawerSurfaceDragOverAction =
    function handleDrawerSurfaceDragOverAction(
      context: ShowcaseReorderContext,
      event: LockedReactDragEvent<LockedHTMLElement>,
    ): void {
      if (context.draggedId === undefined) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();
      Reflect.set(event.dataTransfer, "dropEffect", "move");
      updateDrawerSurfaceTarget(context);
    },
  updateDrawerIntoTarget = function updateDrawerIntoTarget(
    context: ShowcaseReorderContext,
    parentId: number,
  ): void {
    context.setDrawerTarget((current) => {
      if (
        current?.childId === parentId &&
        current.parentId === parentId &&
        current.placement === "into"
      ) {
        return current;
      }
      return { childId: parentId, parentId, placement: "into" };
    });
  },
  handleDrawerIntoDragOverAction = function handleDrawerIntoDragOverAction(
    context: ShowcaseReorderContext,
    event: LockedReactDragEvent<LockedHTMLElement>,
    parentId: number,
  ): void {
    if (context.draggedId === undefined) {
      return;
    }
    autoScroll(event);
    event.stopPropagation();
    event.preventDefault();
    Reflect.set(event.dataTransfer, "dropEffect", "move");
    updateDrawerIntoTarget(context, parentId);
  },
  createDrawerDragOverHandler = function createDrawerDragOverHandler(
    context: ShowcaseReorderContext,
  ): DrawerDragOverHandler {
    return (event, childId, options): void => {
      handleDrawerDragOverAction(context, {
        childId,
        children: options.children,
        event,
        parentId: options.parentId,
      });
    };
  },
  createDrawerIntoDragOverHandler = function createDrawerIntoDragOverHandler(
    context: ShowcaseReorderContext,
  ): DrawerIntoDragOverHandler {
    return (event, parentId): void => {
      handleDrawerIntoDragOverAction(context, event, parentId);
    };
  },
  createDrawerSurfaceDragOverHandler =
    function createDrawerSurfaceDragOverHandler(
      context: ShowcaseReorderContext,
    ): DrawerSurfaceDragOverHandler {
      return (event): void => {
        handleDrawerSurfaceDragOverAction(context, event);
      };
    },
  createDrawerHandlers = function createDrawerHandlers(
    context: ShowcaseReorderContext,
  ): DrawerHandlers {
    return {
      handleDrawerDragOver: createDrawerDragOverHandler(context),
      handleDrawerIntoDragOver: createDrawerIntoDragOverHandler(context),
      handleDrawerSurfaceDragOver: createDrawerSurfaceDragOverHandler(context),
    };
  };

export default createDrawerHandlers;
