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

const { autoScroll, drawerRowPlacement, indexForDrop, prepareDrawerRowDrag } =
    showcaseReorderGeometryModule,
  createDrawerHandlers = function createDrawerHandlers(
    context: ShowcaseReorderContext,
  ): DrawerHandlers {
    const { draggedId, drawerId, setDrawerTarget } = context,
      drawerRowDrop = function drawerRowDrop(
        event: LockedReactDragEvent<LockedHTMLElement>,
        childId: number,
        children: readonly DomainTypes.ShowcaseNode[],
      ): { index: number | undefined; placement: "before" | "after" } {
        const rect = event.currentTarget.getBoundingClientRect(),
          placement = drawerRowPlacement(event, rect);
        return {
          index: indexForDrop({
            children,
            placement,
            sourceId: draggedId,
            targetId: childId,
          }),
          placement,
        };
      },
      handleDrawerDragOver = function handleDrawerDragOver(
        event: LockedReactDragEvent<LockedHTMLElement>,
        childId: number,
        {
          parentId: targetParent,
          children,
        }: {
          readonly parentId: number | undefined;
          readonly children: readonly DomainTypes.ShowcaseNode[];
        },
      ): void {
        if (draggedId === undefined) {
          return;
        }

        autoScroll(event);
        prepareDrawerRowDrag(event);
        const drop = drawerRowDrop(event, childId, children);

        if (drop.index === undefined) {
          return;
        }

        setDrawerTarget((current) => {
          if (
            current?.childId === childId &&
            current.parentId === targetParent &&
            current.placement === drop.placement
          ) {
            return current;
          }
          return {
            childId,
            parentId: targetParent,
            placement: drop.placement,
          };
        });
      },
      // The drawer's own surface (title, padding, gaps between rows): dropping here
      // Appends to the open grouping, the same promise an early release on the card
      // Makes. Rows stop propagation, so they keep their precise before/after.
      handleDrawerSurfaceDragOver = function handleDrawerSurfaceDragOver(
        event: LockedReactDragEvent<LockedHTMLElement>,
        _options: {
          readonly children?: readonly DomainTypes.ShowcaseNode[];
        } = {},
      ): void {
        if (draggedId === undefined) {
          return;
        }

        event.stopPropagation();
        event.preventDefault();
        Reflect.set(event.dataTransfer, "dropEffect", "move");
        setDrawerTarget((current) => {
          if (
            current !== undefined &&
            current.childId === undefined &&
            current.parentId === drawerId &&
            current.placement === "into"
          ) {
            return current;
          }
          return {
            childId: undefined,
            parentId: drawerId,
            placement: "into",
          };
        });
      },
      handleDrawerIntoDragOver = function handleDrawerIntoDragOver(
        event: LockedReactDragEvent<LockedHTMLElement>,
        parentId: number,
      ): void {
        if (draggedId === undefined) {
          return;
        }

        autoScroll(event);
        event.stopPropagation();
        event.preventDefault();
        Reflect.set(event.dataTransfer, "dropEffect", "move");
        setDrawerTarget((current) => {
          if (
            current?.childId === parentId &&
            current.parentId === parentId &&
            current.placement === "into"
          ) {
            return current;
          }
          return { childId: parentId, parentId, placement: "into" };
        });
      };

    return {
      handleDrawerDragOver,
      handleDrawerIntoDragOver,
      handleDrawerSurfaceDragOver,
    };
  };

export default createDrawerHandlers;
