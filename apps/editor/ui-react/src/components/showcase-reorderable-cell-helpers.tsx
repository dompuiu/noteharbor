import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";

type ReorderCellHandlers = ShowcaseReorderableCellTypes["reorderCellHandlers"];
type ReorderDropTarget = ShowcaseReorderableCellTypes["reorderDropTarget"];
type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type ShowcaseReorderHandle =
  ShowcaseReorderableCellTypes["showcaseReorderHandle"];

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
  showcaseReorderableCellHelpersModule = {
    reorderCellClassName,
    reorderCellContent,
    reorderCellGrip,
    reorderCellHandlers,
    reorderDropPlacement,
  };

export default showcaseReorderableCellHelpersModule;
