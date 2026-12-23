import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";

interface ReorderDropTarget {
  readonly nodeId: number;
  readonly placement: "before" | "after" | "into";
}

interface ShowcaseReorderHandle {
  readonly draggedId: number | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly drawerId: number | undefined;
  readonly clear: () => void;
  readonly handleDragStart: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly handleDragLeave: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly handleDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options?: { readonly container?: boolean },
  ) => void;
  readonly handleDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
}

interface ReorderableCellRender {
  readonly grip: LockedReactNode;
  readonly menu: LockedReactNode;
}

interface ReorderCellHandlers {
  readonly onDragEnd: (() => void) | undefined;
  readonly onDragLeave:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDragOver:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDragStart:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDrop:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
}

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
    readonly draggedId: number | undefined;
    readonly drawerId: number | undefined;
    readonly embedded: boolean;
    readonly enabled: boolean;
    readonly nodeId: number;
    readonly placement: ReorderDropTarget["placement"] | undefined;
    readonly springing: boolean;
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
  ReorderCellGripDots = function ReorderCellGripDots(): JSX.Element {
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
    readonly container: boolean;
    readonly label: string | undefined;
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
    readonly clear: (() => void) | undefined;
    readonly container: boolean;
    readonly enabled: boolean;
    readonly handleDragLeave:
      | ShowcaseReorderHandle["handleDragLeave"]
      | undefined;
    readonly handleDragOver:
      | ShowcaseReorderHandle["handleDragOver"]
      | undefined;
    readonly handleDragStart:
      | ShowcaseReorderHandle["handleDragStart"]
      | undefined;
    readonly handleDrop: ShowcaseReorderHandle["handleDrop"] | undefined;
    readonly nodeId: number;
    readonly targetChildren: readonly DomainTypes.ShowcaseNode[];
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
    readonly children:
      | LockedReactNode
      | ((render: ReorderableCellRender) => LockedReactNode);
    readonly embedded: boolean;
    readonly grip: LockedReactNode;
    readonly menu: LockedReactNode | undefined;
    readonly title: string | undefined;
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
          {title !== undefined && title.length > 0 && (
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
