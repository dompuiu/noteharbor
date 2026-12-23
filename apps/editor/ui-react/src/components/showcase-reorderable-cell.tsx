import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";
import showcaseReorderableCellHelpersModule from "./showcase-reorderable-cell-helpers";

type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type ShowcaseReorderHandle =
  ShowcaseReorderableCellTypes["showcaseReorderHandle"];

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
    reorderDropPlacement,
  } = showcaseReorderableCellHelpersModule,
  ShowcaseReorderableCell = function ShowcaseReorderableCell({
    nodeId,
    label,
    title,
    reorder,
    menu,
    children,
    embedded = false,
    container = false,
    drawer,
    targetChildren = [],
    springing = false,
  }: ShowcaseReorderableCellProperties): JSX.Element {
    const isEnabled = reorder !== undefined,
      {
        draggedId,
        dropTarget,
        drawerId,
        clear,
        handleDragStart,
        handleDragLeave,
        handleDragOver,
        handleDrop,
      } = reorder ?? {},
      placement = reorderDropPlacement(isEnabled, dropTarget, nodeId),
      elementClass = reorderCellClassName({
        draggedId,
        drawerId,
        embedded,
        enabled: isEnabled,
        nodeId,
        placement,
        springing,
      }),
      grip = reorderCellGrip(isEnabled, container, label),
      handlers = reorderCellHandlers({
        clear,
        container,
        enabled: isEnabled,
        handleDragLeave,
        handleDragOver,
        handleDragStart,
        handleDrop,
        nodeId,
        targetChildren,
      }),
      content = reorderCellContent({
        children,
        embedded,
        grip,
        menu,
        title,
      });
    return (
      <div
        className={elementClass}
        draggable={isEnabled}
        onDragEnd={handlers.onDragEnd}
        onDragLeave={handlers.onDragLeave}
        onDragOver={handlers.onDragOver}
        onDragStart={handlers.onDragStart}
        onDrop={handlers.onDrop}
      >
        {springing && (
          <span aria-hidden="true" className="showcase-spring-hold">
            Hold to open · release to append
          </span>
        )}
        {content}
        {drawer}
      </div>
    );
  };

export default ShowcaseReorderableCell;
