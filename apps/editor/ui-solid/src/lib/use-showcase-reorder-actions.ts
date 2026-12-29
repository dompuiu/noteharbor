import type ShowcaseReorderController from "./showcase-reorder-controller";

type ActionsSolid = Omit<
  ShowcaseReorderController,
  | "actions"
  | "draggedId"
  | "drawerId"
  | "drawerTarget"
  | "dropTarget"
  | "springId"
>;
type DragActionsSolid = Pick<
  ActionsSolid,
  "handleDragLeave" | "handleDragOver" | "handleDragStart"
>;
type DropActionsSolid = Pick<ActionsSolid, "clear" | "handleDrop">;
type RowActionsSolid = Pick<
  ActionsSolid,
  "handleDrawerDragOver" | "handleDrawerDrop" | "handleDrawerIntoDragOver"
>;
type SurfaceActionsSolid = Pick<
  ActionsSolid,
  | "handleDrawerIntoDrop"
  | "handleDrawerSurfaceDragOver"
  | "handleDrawerSurfaceDrop"
>;

const createDragActionsSolid = function createDragActionsSolid(
    actionsSolid: ActionsSolid,
  ): DragActionsSolid {
    return {
      handleDragLeave: (eventSolid, nodeIdSolid): void => {
        actionsSolid.handleDragLeave(eventSolid, nodeIdSolid);
      },
      handleDragOver: (eventSolid, nodeIdSolid, optionsSolid): void => {
        actionsSolid.handleDragOver(eventSolid, nodeIdSolid, optionsSolid);
      },
      handleDragStart: (eventSolid, nodeIdSolid): void => {
        actionsSolid.handleDragStart(eventSolid, nodeIdSolid);
      },
    };
  },
  createDropActionsSolid = function createDropActionsSolid(
    actionsSolid: ActionsSolid,
  ): DropActionsSolid {
    return {
      clear: (): void => {
        actionsSolid.clear();
      },
      handleDrop: (eventSolid, targetIdSolid, optionsSolid): void => {
        actionsSolid.handleDrop(eventSolid, targetIdSolid, optionsSolid);
      },
    };
  },
  createRowActionsSolid = function createRowActionsSolid(
    actionsSolid: ActionsSolid,
  ): RowActionsSolid {
    return {
      handleDrawerDragOver: (eventSolid, childIdSolid, optionsSolid): void => {
        actionsSolid.handleDrawerDragOver(
          eventSolid,
          childIdSolid,
          optionsSolid,
        );
      },
      handleDrawerDrop: (eventSolid, childIdSolid, optionsSolid): void => {
        actionsSolid.handleDrawerDrop(eventSolid, childIdSolid, optionsSolid);
      },
      handleDrawerIntoDragOver: (eventSolid, parentIdSolid): void => {
        actionsSolid.handleDrawerIntoDragOver(eventSolid, parentIdSolid);
      },
    };
  },
  createSurfaceActionsSolid = function createSurfaceActionsSolid(
    actionsSolid: ActionsSolid,
  ): SurfaceActionsSolid {
    return {
      handleDrawerIntoDrop: (eventSolid, parentIdSolid, optionsSolid): void => {
        actionsSolid.handleDrawerIntoDrop(
          eventSolid,
          parentIdSolid,
          optionsSolid,
        );
      },
      handleDrawerSurfaceDragOver: (eventSolid, optionsSolid): void => {
        actionsSolid.handleDrawerSurfaceDragOver(eventSolid, optionsSolid);
      },
      handleDrawerSurfaceDrop: (eventSolid, optionsSolid): void => {
        actionsSolid.handleDrawerSurfaceDrop(eventSolid, optionsSolid);
      },
    };
  },
  useReorderActionsSolid = function useReorderActionsSolid(
    actionsSolid: ActionsSolid,
  ): ActionsSolid {
    return {
      ...createDragActionsSolid(actionsSolid),
      ...createDropActionsSolid(actionsSolid),
      ...createRowActionsSolid(actionsSolid),
      ...createSurfaceActionsSolid(actionsSolid),
    };
  },
  showcaseReorderActionsModuleSolid = {
    useReorderActions: useReorderActionsSolid,
  };

export default showcaseReorderActionsModuleSolid;
