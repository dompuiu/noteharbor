import type { DragEvent as ReactDragEvent, ReactNode } from "react";
import type { ShowcaseNode } from "../types/domain";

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
    options?: { children?: ShowcaseNode[] },
  ) => void;
}

interface ReorderableCellRender {
  grip: ReactNode;
  menu: ReactNode;
}

interface ShowcaseReorderableCellProps {
  nodeId: number;
  label: string | undefined;
  title?: string;
  reorder?: ShowcaseReorderHandle;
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
  title,
  reorder,
  menu,
  children,
  embedded = false,
  container = false,
  drawer,
  targetChildren = [],
  springing = false,
}: ShowcaseReorderableCellProps) {
  const enabled = reorder != undefined,
    {
      draggedId,
      dropTarget,
      drawerId,
      clear,
      handleDragStart,
      handleDragLeave,
      handleDragOver,
      handleDrop,
    } = reorder ?? {};
  let placement,
    className,
    grip,
    text,
    text2,
    text3,
    text4,
    text5,
    text6,
    resolvedOnDragEnd: (() => void) | undefined,
    resolvedOnDragLeave:
      | ((event: ReactDragEvent<HTMLDivElement>) => void)
      | undefined,
    resolvedOnDragOver:
      | ((event: ReactDragEvent<HTMLDivElement>) => void)
      | undefined,
    resolvedOnDragStart:
      | ((event: ReactDragEvent<HTMLDivElement>) => void)
      | undefined,
    resolvedOnDrop:
      | ((event: ReactDragEvent<HTMLDivElement>) => void)
      | undefined,
    content;
  if (enabled && dropTarget?.nodeId === nodeId) {
    placement = dropTarget.placement;
  } else {
    placement = undefined;
  }

  if (enabled) {
    text = " showcase-reorder-cell--draggable";
  } else {
    text = "";
  }

  if (enabled && draggedId === nodeId) {
    text2 = " showcase-reorder-cell--dragging";
  } else {
    text2 = "";
  }

  if (placement) {
    text3 = ` showcase-reorder-cell--drop-${placement}`;
  } else {
    text3 = "";
  }

  if (enabled && drawerId === nodeId) {
    text4 = " showcase-reorder-cell--nest-open";
  } else {
    text4 = "";
  }

  if (springing) {
    text5 = " showcase-reorder-cell--springing";
  } else {
    text5 = "";
  }

  if (embedded) {
    text6 = " showcase-reorder-cell--embedded";
  } else {
    text6 = "";
  }
  className = `showcase-reorder-cell${text}${text2}${text3}${text4}${text5}${
    text6
  }`;
  if (enabled) {
    let resolvedTitle;
    if (container) {
      resolvedTitle = " or nest";
    } else {
      resolvedTitle = "";
    }
    grip = (
      <span
        aria-hidden="true"
        className="showcase-reorder-handle"
        title={`Drag ${label} to reorder${resolvedTitle}`}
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
    );
  } else {
    grip = undefined;
  }

  if (enabled) {
    resolvedOnDragEnd = clear;
  } else {
    resolvedOnDragEnd = undefined;
  }

  if (enabled) {
    resolvedOnDragLeave = (event) => handleDragLeave?.(event, nodeId);
  } else {
    resolvedOnDragLeave = undefined;
  }

  if (enabled) {
    resolvedOnDragOver = (event) =>
      handleDragOver?.(event, nodeId, { container });
  } else {
    resolvedOnDragOver = undefined;
  }

  if (enabled) {
    resolvedOnDragStart = (event) => handleDragStart?.(event, nodeId);
  } else {
    resolvedOnDragStart = undefined;
  }

  if (enabled) {
    resolvedOnDrop = (event) =>
      handleDrop?.(event, nodeId, { children: targetChildren });
  } else {
    resolvedOnDrop = undefined;
  }

  if (embedded) {
    if (typeof children === "function") {
      content = children({ grip, menu });
    } else {
      content = children;
    }
  } else {
    content = (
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
  }
  return (
    <div
      className={className}
      draggable={enabled}
      onDragEnd={resolvedOnDragEnd}
      onDragLeave={resolvedOnDragLeave}
      onDragOver={resolvedOnDragOver}
      onDragStart={resolvedOnDragStart}
      onDrop={resolvedOnDrop}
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

export { ShowcaseReorderableCell };
