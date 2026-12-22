import type { DragEvent as ReactDragEvent, ReactNode } from "react";
import type DomainTypes from "../types/domain";

interface ReorderDropTarget {
  nodeId: number;
  placement: "before" | "after" | "into";
}

interface ShowcaseReorderHandle {
  draggedId: number | undefined;
  dropTarget: ReorderDropTarget | undefined;
  drawerId: number | undefined;
  clear: () => void;
  handleDragStart: (event: ReactDragEvent<HTMLElement>, nodeId: number) => void;
  handleDragLeave: (event: ReactDragEvent<HTMLElement>, nodeId: number) => void;
  handleDragOver: (
    event: ReactDragEvent<HTMLElement>,
    nodeId: number,
    options?: { container?: boolean },
  ) => void;
  handleDrop: (
    event: ReactDragEvent<HTMLElement>,
    nodeId: number,
    options?: { children?: DomainTypes.ShowcaseNode[] },
  ) => void;
}

interface ReorderableCellRender {
  grip: ReactNode;
  menu: ReactNode;
}

interface ReorderCellHandlers {
  onDragEnd: (() => void) | undefined;
  onDragLeave: ((event: ReactDragEvent<HTMLDivElement>) => void) | undefined;
  onDragOver: ((event: ReactDragEvent<HTMLDivElement>) => void) | undefined;
  onDragStart: ((event: ReactDragEvent<HTMLDivElement>) => void) | undefined;
  onDrop: ((event: ReactDragEvent<HTMLDivElement>) => void) | undefined;
}

interface ShowcaseReorderableCellProperties {
  nodeId: number;
  label: string | undefined;
  title?: string;
  reorder?: ShowcaseReorderHandle;
  menu?: ReactNode;
  children: ReactNode | ((render: ReorderableCellRender) => ReactNode);
  embedded?: boolean;
  container?: boolean;
  drawer?: ReactNode;
  targetChildren?: DomainTypes.ShowcaseNode[];
  springing?: boolean;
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
const reorderDropPlacement = function reorderDropPlacement(
    isEnabled: boolean,
    dropTarget: ReorderDropTarget | undefined,
    nodeId: number,
  ): ReorderDropTarget["placement"] | undefined {
    if (isEnabled && dropTarget?.nodeId === nodeId) {
      return dropTarget.placement;
    }
    return undefined;
  },
  reorderClassFlag = function reorderClassFlag(
    isActive: boolean,
    name: string,
  ): string {
    if (isActive) {
      return ` ${name}`;
    }
    return "";
  },
  reorderCellClassName = function reorderCellClassName({
    draggedId,
    drawerId,
    embedded,
    enabled,
    nodeId,
    placement,
    springing,
  }: {
    draggedId: number | undefined;
    drawerId: number | undefined;
    embedded: boolean;
    enabled: boolean;
    nodeId: number;
    placement: ReorderDropTarget["placement"] | undefined;
    springing: boolean;
  }): string {
    return [
      "showcase-reorder-cell",
      reorderClassFlag(enabled, "showcase-reorder-cell--draggable"),
      reorderClassFlag(
        enabled && draggedId === nodeId,
        "showcase-reorder-cell--dragging",
      ),
      reorderClassFlag(
        Boolean(placement),
        `showcase-reorder-cell--drop-${placement}`,
      ),
      reorderClassFlag(
        enabled && drawerId === nodeId,
        "showcase-reorder-cell--nest-open",
      ),
      reorderClassFlag(springing, "showcase-reorder-cell--springing"),
      reorderClassFlag(embedded, "showcase-reorder-cell--embedded"),
    ].join("");
  },
  gripTitle = function gripTitle(
    isContainer: boolean,
    label: string | undefined,
  ): string {
    if (isContainer) {
      return `Drag ${label} to reorder or nest`;
    }
    return `Drag ${label} to reorder`;
  },
  ReorderCellGripDots = function ReorderCellGripDots() {
    return (
      <g fill="currentColor">
        <circle cx="3.5" cy="2.5" r="1.1" />
        <circle cx="8.5" cy="2.5" r="1.1" />
        <circle cx="3.5" cy="6" r="1.1" />
        <circle cx="8.5" cy="6" r="1.1" />
        <circle cx="3.5" cy="9.5" r="1.1" />
        <circle cx="8.5" cy="9.5" r="1.1" />
      </g>
    );
  },
  ReorderCellGrip = function ReorderCellGrip({
    container,
    label,
  }: {
    container: boolean;
    label: string | undefined;
  }): ReactNode {
    return (
      <span
        aria-hidden="true"
        className="showcase-reorder-handle"
        title={gripTitle(container, label)}
      >
        <svg
          aria-hidden="true"
          className="showcase-reorder-grip"
          focusable="false"
          height="12"
          viewBox="0 0 12 12"
          width="12"
        >
          <ReorderCellGripDots />
        </svg>
      </span>
    );
  },
  reorderCellGrip = function reorderCellGrip(
    isEnabled: boolean,
    isContainer: boolean,
    label: string | undefined,
  ): ReactNode {
    if (!isEnabled) {
      return undefined;
    }
    return <ReorderCellGrip container={isContainer} label={label} />;
  },
  reorderCellHandlers = function reorderCellHandlers({
    clear,
    container,
    enabled,
    handleDragLeave,
    handleDragOver,
    handleDragStart,
    handleDrop,
    nodeId,
    targetChildren,
  }: {
    clear: (() => void) | undefined;
    container: boolean;
    enabled: boolean;
    handleDragLeave: ShowcaseReorderHandle["handleDragLeave"] | undefined;
    handleDragOver: ShowcaseReorderHandle["handleDragOver"] | undefined;
    handleDragStart: ShowcaseReorderHandle["handleDragStart"] | undefined;
    handleDrop: ShowcaseReorderHandle["handleDrop"] | undefined;
    nodeId: number;
    targetChildren: DomainTypes.ShowcaseNode[];
  }): ReorderCellHandlers {
    if (!enabled) {
      return {
        onDragEnd: undefined,
        onDragLeave: undefined,
        onDragOver: undefined,
        onDragStart: undefined,
        onDrop: undefined,
      };
    }
    return {
      onDragEnd: clear,
      onDragLeave: (event) => handleDragLeave?.(event, nodeId),
      onDragOver: (event) => handleDragOver?.(event, nodeId, { container }),
      onDragStart: (event) => handleDragStart?.(event, nodeId),
      onDrop: (event) =>
        handleDrop?.(event, nodeId, { children: targetChildren }),
    };
  },
  reorderCellContent = function reorderCellContent({
    children,
    embedded,
    grip,
    menu,
    title,
  }: {
    children: ReactNode | ((render: ReorderableCellRender) => ReactNode);
    embedded: boolean;
    grip: ReactNode;
    menu: ReactNode | undefined;
    title: string | undefined;
  }): ReactNode {
    if (embedded) {
      if (typeof children === "function") {
        return children({ grip, menu });
      }
      return children;
    }
    return (
      <>
        <div className="showcase-reorder-bar">
          {grip}
          {title && (
            <span
              aria-hidden="true"
              className="showcase-reorder-title"
              title={title}
            >
              {title}
            </span>
          )}
          {menu}
        </div>
        {children}
      </>
    );
  },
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
  }: ShowcaseReorderableCellProperties) {
    const isEnabled = reorder != undefined,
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
        {Boolean(springing) && (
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
