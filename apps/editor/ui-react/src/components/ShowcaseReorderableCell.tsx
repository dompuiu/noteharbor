import type { DragEvent as ReactDragEvent, ReactNode } from "react";
import type { ShowcaseNode } from "../types/domain";

interface ReorderDropTarget {
  nodeId: number;
  placement: "before" | "after" | "into";
}

interface ShowcaseReorderHandle {
  draggedId: number | null;
  dropTarget: ReorderDropTarget | null;
  drawerId: number | null;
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
    options?: { children?: ShowcaseNode[] },
  ) => void;
}

interface ReorderableCellRender {
  grip: ReactNode;
  menu: ReactNode;
}

interface ShowcaseReorderableCellProps {
  nodeId: number;
  label: string | null;
  title?: string | null;
  reorder?: ShowcaseReorderHandle | null;
  menu?: ReactNode;
  children: ReactNode | ((render: ReorderableCellRender) => ReactNode);
  embedded?: boolean;
  container?: boolean;
  drawer?: ReactNode;
  targetChildren?: ShowcaseNode[];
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
const ShowcaseReorderableCell = function ShowcaseReorderableCell({
  nodeId,
  label,
  title = null,
  reorder,
  menu = null,
  children,
  embedded = false,
  container = false,
  drawer = null,
  targetChildren = [],
  springing = false,
}: ShowcaseReorderableCellProps) {
  const enabled = reorder != null,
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
    placement =
      enabled && dropTarget?.nodeId === nodeId ? dropTarget.placement : null,
    className = `showcase-reorder-cell${enabled ? " showcase-reorder-cell--draggable" : ""}${
      enabled && draggedId === nodeId ? " showcase-reorder-cell--dragging" : ""
    }${placement ? ` showcase-reorder-cell--drop-${placement}` : ""}${
      enabled && drawerId === nodeId ? " showcase-reorder-cell--nest-open" : ""
    }${springing ? " showcase-reorder-cell--springing" : ""}${
      embedded ? " showcase-reorder-cell--embedded" : ""
    }`,
    grip = enabled ? (
      <span
        aria-hidden="true"
        className="showcase-reorder-handle"
        title={`Drag ${label} to reorder${container ? " or nest" : ""}`}
      >
        <svg
          aria-hidden="true"
          className="showcase-reorder-grip"
          focusable="false"
          height="12"
          viewBox="0 0 12 12"
          width="12"
        >
          <g fill="currentColor">
            <circle cx="3.5" cy="2.5" r="1.1" />
            <circle cx="8.5" cy="2.5" r="1.1" />
            <circle cx="3.5" cy="6" r="1.1" />
            <circle cx="8.5" cy="6" r="1.1" />
            <circle cx="3.5" cy="9.5" r="1.1" />
            <circle cx="8.5" cy="9.5" r="1.1" />
          </g>
        </svg>
      </span>
    ) : null;

  return (
    <div
      className={className}
      draggable={enabled}
      onDragEnd={enabled ? clear : undefined}
      onDragLeave={
        enabled ? (event) => handleDragLeave?.(event, nodeId) : undefined
      }
      onDragOver={
        enabled
          ? (event) => handleDragOver?.(event, nodeId, { container })
          : undefined
      }
      onDragStart={
        enabled ? (event) => handleDragStart?.(event, nodeId) : undefined
      }
      onDrop={
        enabled
          ? (event) => handleDrop?.(event, nodeId, { children: targetChildren })
          : undefined
      }
    >
      {springing ? (
        <span aria-hidden="true" className="showcase-spring-hold">
          Hold to open · release to append
        </span>
      ) : null}
      {embedded ? (
        // An embedded card draws its own frame, so it places the menu itself:
        // The render function receives it and decides where it sits.
        typeof children === "function" ? (
          children({ grip, menu })
        ) : (
          children
        )
      ) : (
        <>
          <div className="showcase-reorder-bar">
            {grip}
            {title ? (
              <span
                aria-hidden="true"
                className="showcase-reorder-title"
                title={title}
              >
                {title}
              </span>
            ) : null}
            {menu}
          </div>
          {children}
        </>
      )}
      {drawer}
    </div>
  );
};

export { ShowcaseReorderableCell };
