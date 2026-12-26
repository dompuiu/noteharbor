"use no memo";

import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";

type ReorderCellHandlers = ShowcaseReorderableCellTypes["reorderCellHandlers"];
type ReorderDropTarget = ShowcaseReorderableCellTypes["reorderDropTarget"];
type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type ShowcaseReorderHandle =
  ShowcaseReorderableCellTypes["showcaseReorderHandle"];
type ReorderDragHandlers = Pick<
  ReorderCellHandlers,
  "onDragEnd" | "onDragLeave" | "onDragOver"
>;
type ReorderDropHandlers = Pick<ReorderCellHandlers, "onDragStart" | "onDrop">;

interface ReorderCellClassNameOptions {
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly embedded: boolean;
  readonly enabled: boolean;
  readonly nodeId: number;
  readonly placement: ReorderDropTarget["placement"] | undefined;
  readonly springing: boolean;
}

interface ReorderCellGripProperties {
  readonly container: boolean;
  readonly label: string | undefined;
}

interface ReorderCellHandlersOptions {
  readonly clear: (() => void) | undefined;
  readonly container: boolean;
  readonly enabled: boolean;
  readonly handleDragLeave:
    | ShowcaseReorderHandle["handleDragLeave"]
    | undefined;
  readonly handleDragOver: ShowcaseReorderHandle["handleDragOver"] | undefined;
  readonly handleDragStart:
    | ShowcaseReorderHandle["handleDragStart"]
    | undefined;
  readonly handleDrop: ShowcaseReorderHandle["handleDrop"] | undefined;
  readonly nodeId: number;
  readonly targetChildren: readonly DomainTypes.ShowcaseNode[];
}

interface ReorderCellContentOptions {
  readonly children:
    | LockedReactNode
    | ((render: ReorderableCellRender) => LockedReactNode);
  readonly embedded: boolean;
  readonly grip: LockedReactNode;
  readonly menu: LockedReactNode | undefined;
  readonly title: string | undefined;
}

interface ReorderCellTitleProperties {
  readonly title: string | undefined;
}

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
  reorderCellInteractionClass = function reorderCellInteractionClass(
    options: ReorderCellClassNameOptions,
  ): string {
    const { draggedId, enabled, nodeId, placement } = options;
    return [
      reorderClassFlag(enabled, "showcase-reorder-cell--draggable"),
      reorderClassFlag(
        enabled && draggedId === nodeId,
        "showcase-reorder-cell--dragging",
      ),
      reorderClassFlag(
        Boolean(placement),
        `showcase-reorder-cell--drop-${placement}`,
      ),
    ].join("");
  },
  reorderCellStateClass = function reorderCellStateClass(
    options: ReorderCellClassNameOptions,
  ): string {
    const { drawerId, embedded, enabled, nodeId, springing } = options;
    return [
      reorderClassFlag(
        enabled && drawerId === nodeId,
        "showcase-reorder-cell--nest-open",
      ),
      reorderClassFlag(springing, "showcase-reorder-cell--springing"),
      reorderClassFlag(embedded, "showcase-reorder-cell--embedded"),
    ].join("");
  },
  reorderCellClassName = function reorderCellClassName(
    options: ReorderCellClassNameOptions,
  ): string {
    return [
      "showcase-reorder-cell",
      reorderCellInteractionClass(options),
      reorderCellStateClass(options),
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
  ReorderCellGripSvg = function ReorderCellGripSvg(): JSX.Element {
    return (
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
    );
  },
  ReorderCellGrip = function ReorderCellGrip({
    container,
    label,
  }: ReorderCellGripProperties): ReactNode {
    return (
      <span
        aria-hidden="true"
        className="showcase-reorder-handle"
        title={gripTitle(container, label)}
      >
        <ReorderCellGripSvg />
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
  emptyReorderCellHandlers =
    function emptyReorderCellHandlers(): ReorderCellHandlers {
      return {
        onDragEnd: undefined,
        onDragLeave: undefined,
        onDragOver: undefined,
        onDragStart: undefined,
        onDrop: undefined,
      };
    },
  reorderDragHandlers = function reorderDragHandlers(
    options: ReorderCellHandlersOptions,
  ): ReorderDragHandlers {
    return {
      onDragEnd: options.clear,
      onDragLeave: (event): void => {
        options.handleDragLeave?.(event, options.nodeId);
      },
      onDragOver: (event): void => {
        options.handleDragOver?.(event, options.nodeId, {
          container: options.container,
        });
      },
    };
  },
  reorderDropHandlers = function reorderDropHandlers(
    options: ReorderCellHandlersOptions,
  ): ReorderDropHandlers {
    return {
      onDragStart: (event): void => {
        options.handleDragStart?.(event, options.nodeId);
      },
      onDrop: (event): void => {
        options.handleDrop?.(event, options.nodeId, {
          children: options.targetChildren,
        });
      },
    };
  },
  reorderCellHandlers = function reorderCellHandlers(
    options: ReorderCellHandlersOptions,
  ): ReorderCellHandlers {
    if (!options.enabled) {
      return emptyReorderCellHandlers();
    }
    return {
      ...reorderDragHandlers(options),
      ...reorderDropHandlers(options),
    };
  },
  reorderCellEmbeddedContent = function reorderCellEmbeddedContent({
    children,
    grip,
    menu,
  }: ReorderCellContentOptions): ReactNode {
    if (typeof children === "function") {
      return children({ grip, menu });
    }
    return children;
  },
  ReorderCellTitle = function ReorderCellTitle({
    title,
  }: ReorderCellTitleProperties): JSX.Element | undefined {
    if (title === undefined || title.length === 0) {
      return undefined;
    }
    return (
      <span aria-hidden="true" className="showcase-reorder-title" title={title}>
        {title}
      </span>
    );
  },
  reorderCellContent = function reorderCellContent(
    options: ReorderCellContentOptions,
  ): ReactNode {
    if (options.embedded) {
      return reorderCellEmbeddedContent(options);
    }
    return (
      <>
        <div className="showcase-reorder-bar">
          {options.grip}
          <ReorderCellTitle title={options.title} />
          {options.menu}
        </div>
        {options.children}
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
