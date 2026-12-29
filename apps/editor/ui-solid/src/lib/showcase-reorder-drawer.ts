/* oxlint-disable typescript/no-unsafe-type-assertion -- The showcase-reorder-drawer module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";

type DrawerDragEventSolid = LockedDOMDragEvent;

interface DrawerHandlers {
  readonly handleDrawerDragOver: (
    eventSolid: DrawerDragEventSolid,
    childIdSolid: number,
    optionsSolid: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerIntoDragOver: (
    eventSolid: DrawerDragEventSolid,
    parentIdSolid: number,
  ) => void;
  readonly handleDrawerSurfaceDragOver: (
    eventSolid: DrawerDragEventSolid,
    _options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
}

interface DrawerDragRequest {
  readonly childId: number;
  readonly children: readonly DomainTypes.ShowcaseNode[];
  readonly event: LockedShowcaseDragEvent;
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

const {
    autoScroll: autoScrollSolid,
    drawerRowPlacement: drawerRowPlacementSolid,
    indexForDrop: indexForDropSolid,
    prepareDrawerRowDrag: prepareDrawerRowDragSolid,
  } = showcaseReorderGeometryModule,
  drawerRowDropSolid = function drawerRowDropSolid(
    contextSolid: ShowcaseReorderContext,
    requestSolid: DrawerDragRequest,
  ): DrawerDropResult {
    const rectSolid = requestSolid.event.currentTarget.getBoundingClientRect(),
      placementSolid = drawerRowPlacementSolid(requestSolid.event, rectSolid);

    return {
      index: indexForDropSolid({
        children: requestSolid.children,
        placement: placementSolid,
        sourceId: contextSolid.draggedId,
        targetId: requestSolid.childId,
      }),
      placement: placementSolid,
    };
  },
  updateDrawerRowTargetSolid = function updateDrawerRowTargetSolid(
    contextSolid: ShowcaseReorderContext,
    updateSolid: DrawerRowTargetUpdate,
  ): void {
    contextSolid.setDrawerTarget((currentSolid) => {
      if (
        currentSolid?.childId === updateSolid.childId &&
        currentSolid.parentId === updateSolid.parentId &&
        currentSolid.placement === updateSolid.drop.placement
      ) {
        return currentSolid;
      }
      return {
        childId: updateSolid.childId,
        parentId: updateSolid.parentId,
        placement: updateSolid.drop.placement,
      };
    });
  },
  handleDrawerDragOverActionSolid = function handleDrawerDragOverActionSolid(
    contextSolid: ShowcaseReorderContext,
    requestSolid: DrawerDragRequest,
  ): void {
    if (contextSolid.draggedId === undefined) {
      return;
    }
    autoScrollSolid(requestSolid.event);
    prepareDrawerRowDragSolid(requestSolid.event);
    const dropSolid = drawerRowDropSolid(contextSolid, requestSolid);

    if (dropSolid.index === undefined) {
      return;
    }
    updateDrawerRowTargetSolid(contextSolid, {
      childId: requestSolid.childId,
      drop: dropSolid,
      parentId: requestSolid.parentId,
    });
  },
  updateDrawerSurfaceTargetSolid = function updateDrawerSurfaceTargetSolid(
    contextSolid: ShowcaseReorderContext,
  ): void {
    contextSolid.setDrawerTarget((currentSolid) => {
      if (
        currentSolid !== undefined &&
        currentSolid.childId === undefined &&
        currentSolid.parentId === contextSolid.drawerId &&
        currentSolid.placement === "into"
      ) {
        return currentSolid;
      }
      return {
        childId: undefined,
        parentId: contextSolid.drawerId,
        placement: "into",
      };
    });
  },
  // The drawer's own surface (title, padding, gaps between rows): dropping here
  // Appends to the open grouping, the same promise an early release on the card
  // Makes. Rows stop propagation, so they keep their precise before/after.
  handleDrawerSurfaceDragOverActionSolid =
    function handleDrawerSurfaceDragOverActionSolid(
      contextSolid: ShowcaseReorderContext,
      eventSolid: LockedShowcaseDragEvent,
    ): void {
      if (contextSolid.draggedId === undefined) {
        return;
      }
      eventSolid.stopPropagation();
      eventSolid.preventDefault();
      Reflect.set(eventSolid.dataTransfer, "dropEffect", "move");
      updateDrawerSurfaceTargetSolid(contextSolid);
    },
  updateDrawerIntoTargetSolid = function updateDrawerIntoTargetSolid(
    contextSolid: ShowcaseReorderContext,
    parentIdSolid: number,
  ): void {
    contextSolid.setDrawerTarget((currentSolid) => {
      if (
        currentSolid?.childId === parentIdSolid &&
        currentSolid.parentId === parentIdSolid &&
        currentSolid.placement === "into"
      ) {
        return currentSolid;
      }
      return {
        childId: parentIdSolid,
        parentId: parentIdSolid,
        placement: "into",
      };
    });
  },
  handleDrawerIntoDragOverActionSolid =
    function handleDrawerIntoDragOverActionSolid(
      contextSolid: ShowcaseReorderContext,
      eventSolid: LockedShowcaseDragEvent,
      parentIdSolid: number,
    ): void {
      if (contextSolid.draggedId === undefined) {
        return;
      }
      autoScrollSolid(eventSolid);
      eventSolid.stopPropagation();
      eventSolid.preventDefault();
      Reflect.set(eventSolid.dataTransfer, "dropEffect", "move");
      updateDrawerIntoTargetSolid(contextSolid, parentIdSolid);
    },
  createDrawerDragOverHandlerSolid = function createDrawerDragOverHandlerSolid(
    contextSolid: ShowcaseReorderContext,
  ): DrawerDragOverHandler {
    return (eventSolid, childIdSolid, optionsSolid): void => {
      handleDrawerDragOverActionSolid(contextSolid, {
        childId: childIdSolid,
        children: optionsSolid.children,
        event: eventSolid as LockedShowcaseDragEvent,
        parentId: optionsSolid.parentId,
      });
    };
  },
  createDrawerIntoDragOverHandlerSolid =
    function createDrawerIntoDragOverHandlerSolid(
      contextSolid: ShowcaseReorderContext,
    ): DrawerIntoDragOverHandler {
      return (eventSolid, parentIdSolid): void => {
        handleDrawerIntoDragOverActionSolid(
          contextSolid,
          eventSolid as LockedShowcaseDragEvent,
          parentIdSolid,
        );
      };
    },
  createDrawerSurfaceDragOverHandlerSolid =
    function createDrawerSurfaceDragOverHandlerSolid(
      contextSolid: ShowcaseReorderContext,
    ): DrawerSurfaceDragOverHandler {
      return (eventSolid): void => {
        handleDrawerSurfaceDragOverActionSolid(
          contextSolid,
          eventSolid as LockedShowcaseDragEvent,
        );
      };
    },
  createDrawerHandlersSolid = function createDrawerHandlersSolid(
    contextSolid: ShowcaseReorderContext,
  ): DrawerHandlers {
    return {
      handleDrawerDragOver: createDrawerDragOverHandlerSolid(contextSolid),
      handleDrawerIntoDragOver:
        createDrawerIntoDragOverHandlerSolid(contextSolid),
      handleDrawerSurfaceDragOver:
        createDrawerSurfaceDragOverHandlerSolid(contextSolid),
    };
  };

export default createDrawerHandlersSolid;
