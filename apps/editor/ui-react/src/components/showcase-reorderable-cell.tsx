"use no memo";

import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";
import showcaseReorderableCellHelpersModule from "./showcase-reorderable-cell-helpers";

type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type ShowcaseReorderHandle =
  ShowcaseReorderableCellTypes["showcaseReorderHandle"];
type ReorderCellHandlers = ShowcaseReorderableCellTypes["reorderCellHandlers"];

interface ShowcaseReorderableCellProperties {
  readonly nodeId: number;
  readonly label: string | undefined;
  readonly title?: string;
  readonly reorder?: ShowcaseReorderHandle;
  readonly menu?: LockedReactNode;
  readonly children:
    | LockedReactNode
    | ((render: ReorderableCellRender) => LockedReactNode);
  readonly embedded?: boolean;
  readonly container?: boolean;
  readonly drawer?: LockedReactNode;
  readonly targetChildren?: readonly DomainTypes.ShowcaseNode[];
  readonly springing?: boolean;
}

interface ReorderCellHandlerModel {
  readonly handlers: ReorderCellHandlers;
  readonly isEnabled: boolean;
}

interface ReorderCellSurfaceProperties {
  readonly children: LockedReactNode;
  readonly elementClass: string;
  readonly handlers: ReorderCellHandlers;
  readonly isEnabled: boolean;
  readonly isSpringing: boolean;
  readonly nodeId: number;
}

// One grid cell in the always-editable showcase canvas. The whole item is the
// Drag source (the grip is only an affordance), and the cell is also the drop
// Target. The top bar is the item's window chrome: the grip on the left, the
// Actions menu on the right, and — when the card has no footer of its own —
// The item's caption as the title in between. A `menu` node renders in the
// Corner, so reorder and per-item actions live on the same item without a
// Separate edit mode.
//
// Catalog cards bring their own rail, so `embedded` suppresses the generic bar
// And hands the grip to the card. The menu stays a sibling of the card button
// (a button cannot contain another button), but the render function also
// Receives it, so the card can place it between the card and its ownership
// Footer: Tab walks the card body, then the dots, then the ownership label.
const {
    reorderCellClassName,
    reorderCellContent,
    reorderCellGrip,
    reorderCellHandlers,
  } = showcaseReorderableCellHelpersModule,
  reorderCellHandlersFor = function reorderCellHandlersFor(
    properties: ShowcaseReorderableCellProperties,
  ): ReorderCellHandlerModel {
    const isEnabled = properties.reorder !== undefined,
      { clear, handleDragLeave, handleDragOver, handleDragStart, handleDrop } =
        properties.reorder ?? {},
      handlers = reorderCellHandlers({
        clear,
        container: properties.container ?? false,
        enabled: isEnabled,
        handleDragLeave,
        handleDragOver,
        handleDragStart,
        handleDrop,
        nodeId: properties.nodeId,
        targetChildren: properties.targetChildren ?? [],
      });
    return { handlers, isEnabled };
  },
  dropPlacementFor = function dropPlacementFor(
    isEnabled: boolean,
    nodeId: number,
    dropTarget:
      | {
          readonly nodeId: number;
          readonly placement: "before" | "after" | "into";
        }
      | undefined,
  ): "before" | "after" | "into" | undefined {
    if (isEnabled && dropTarget?.nodeId === nodeId) {
      return dropTarget.placement;
    }
    return undefined;
  },
  reorderCellClassFor = function reorderCellClassFor(
    properties: ShowcaseReorderableCellProperties,
    isEnabled: boolean,
  ): string {
    const { draggedId, drawerId, dropTarget } = properties.reorder ?? {};
    return reorderCellClassName({
      draggedId,
      drawerId,
      embedded: properties.embedded ?? false,
      enabled: isEnabled,
      nodeId: properties.nodeId,
      placement: dropPlacementFor(isEnabled, properties.nodeId, dropTarget),
      springing: properties.springing ?? false,
    });
  },
  reorderCellContentFor = function reorderCellContentFor(
    properties: ShowcaseReorderableCellProperties,
    isEnabled: boolean,
  ): ReactNode {
    const grip = reorderCellGrip(
      isEnabled,
      properties.container ?? false,
      properties.label,
    );
    return reorderCellContent({
      children: properties.children,
      embedded: properties.embedded ?? false,
      grip,
      menu: properties.menu,
      title: properties.title,
    });
  },
  SpringHoldNotice = function SpringHoldNotice(): JSX.Element {
    return (
      <span aria-hidden="true" className="showcase-spring-hold">
        Hold to open · release to append
      </span>
    );
  },
  ReorderCellSurface = function ReorderCellSurface(
    properties: ReorderCellSurfaceProperties,
  ): JSX.Element {
    return (
      <div
        className={properties.elementClass}
        data-reorder-node-id={properties.nodeId}
        draggable={properties.isEnabled}
        onDragEnd={properties.handlers.onDragEnd}
        onDragLeave={properties.handlers.onDragLeave}
        onDragOver={properties.handlers.onDragOver}
        onDragStart={properties.handlers.onDragStart}
        onDrop={properties.handlers.onDrop}
      >
        {properties.isSpringing && <SpringHoldNotice />}
        {properties.children}
      </div>
    );
  },
  ShowcaseReorderableCell = function ShowcaseReorderableCell(
    properties: ShowcaseReorderableCellProperties,
  ): JSX.Element {
    const { handlers, isEnabled } = reorderCellHandlersFor(properties);
    return (
      <ReorderCellSurface
        elementClass={reorderCellClassFor(properties, isEnabled)}
        handlers={handlers}
        isEnabled={isEnabled}
        isSpringing={properties.springing === true}
        nodeId={properties.nodeId}
      >
        {reorderCellContentFor(properties, isEnabled)}
        {properties.drawer}
      </ReorderCellSurface>
    );
  };

export default ShowcaseReorderableCell;
