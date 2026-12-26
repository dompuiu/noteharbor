import { useLayoutEffect, useMemo, useRef } from "react";
import type ShowcaseReorderController from "./showcase-reorder-controller";

type Actions = Omit<
  ShowcaseReorderController,
  | "actions"
  | "draggedId"
  | "drawerId"
  | "drawerTarget"
  | "dropTarget"
  | "springId"
>;
type ActionsReference = LockedReferenceObject<Actions>;
type DragActions = Pick<
  Actions,
  "handleDragLeave" | "handleDragOver" | "handleDragStart"
>;
type DropActions = Pick<Actions, "clear" | "handleDrop">;
type RowActions = Pick<
  Actions,
  "handleDrawerDragOver" | "handleDrawerDrop" | "handleDrawerIntoDragOver"
>;
type Surface = Pick<
  Actions,
  | "handleDrawerIntoDrop"
  | "handleDrawerSurfaceDragOver"
  | "handleDrawerSurfaceDrop"
>;

const useLatestActions = function useLatestActions(
    actions: Actions,
  ): ActionsReference {
    const reference = useRef(actions);
    useLayoutEffect(() => {
      Reflect.set(reference, "current", actions);
    });
    return reference;
  },
  useDragActions = function useDragActions(actions: Actions): DragActions {
    const reference = useLatestActions(actions);
    return useMemo(() => {
      const returnValue: DragActions = {
        handleDragLeave: (event, nodeId): void => {
          reference.current.handleDragLeave(event, nodeId);
        },
        handleDragOver: (event, nodeId, options): void => {
          reference.current.handleDragOver(event, nodeId, options);
        },
        handleDragStart: (event, nodeId): void => {
          reference.current.handleDragStart(event, nodeId);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useDropActions = function useDropActions(actions: Actions): DropActions {
    const reference = useLatestActions(actions);
    return useMemo(() => {
      const returnValue: DropActions = {
        clear: (): void => {
          reference.current.clear();
        },
        handleDrop: (event, targetId, options): void => {
          reference.current.handleDrop(event, targetId, options);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useRowActions = function useRowActions(actions: Actions): RowActions {
    const reference = useLatestActions(actions);
    return useMemo(() => {
      const returnValue: RowActions = {
        handleDrawerDragOver: (event, childId, options): void => {
          reference.current.handleDrawerDragOver(event, childId, options);
        },
        handleDrawerDrop: (event, childId, options): void => {
          reference.current.handleDrawerDrop(event, childId, options);
        },
        handleDrawerIntoDragOver: (event, parentId): void => {
          reference.current.handleDrawerIntoDragOver(event, parentId);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useSurface = function useSurface(actions: Actions): Surface {
    const reference = useLatestActions(actions);
    return useMemo(() => {
      const returnValue: Surface = {
        handleDrawerIntoDrop: (event, parentId, options): void => {
          reference.current.handleDrawerIntoDrop(event, parentId, options);
        },
        handleDrawerSurfaceDragOver: (event, options): void => {
          reference.current.handleDrawerSurfaceDragOver(event, options);
        },
        handleDrawerSurfaceDrop: (event, options): void => {
          reference.current.handleDrawerSurfaceDrop(event, options);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useReorderActions = function useReorderActions(actions: Actions): Actions {
    const dragActions = useDragActions(actions),
      dropActions = useDropActions(actions),
      rowActions = useRowActions(actions),
      surfaceActions = useSurface(actions);
    return useMemo(() => {
      const returnValue: Actions = {
        ...dragActions,
        ...dropActions,
        ...rowActions,
        ...surfaceActions,
      };
      return returnValue;
    }, [dragActions, dropActions, rowActions, surfaceActions]);
  },
  showcaseReorderActionsModule = {
    useReorderActions,
  };

export default showcaseReorderActionsModule;
