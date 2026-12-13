import type { DragEvent as ReactDragEvent } from "react";
import { Link } from "react-router-dom";
import {
  dropPlacementFor,
  isItemActive,
  isReorderableItem,
  sameRow,
} from "../lib/sidebarModel";
import type { RowScope, SidebarItem } from "../lib/sidebarModel";
import type { useSidebarController } from "../lib/useSidebarController";
import { ItemIcon, RailMark } from "./SidebarIcon";

type SidebarController = ReturnType<typeof useSidebarController>;

interface SidebarRowProps {
  controller: SidebarController;
  item: SidebarItem;
  /** The item's position in the rail's cursor sequence. */
  stopIndex: number;
  pathname: string;
}

type SidebarRowShapeProps = Omit<SidebarRowProps, "pathname"> & {
  active: boolean;
  className: string;
};

// The link classes for one row: the active route, the keyboard cursor, the
// create actions and a pending draft each add their own marker.
function linkClass(
  item: SidebarItem,
  active: boolean,
  cursorIndex: number | null,
  stopIndex: number,
): string {
  return `sidebar-link${active ? " sidebar-link--active" : ""}${
    cursorIndex === stopIndex ? " sidebar-link--cursor" : ""
  }${item.type === "action" ? " sidebar-link--action" : ""}${
    item.pending ? " sidebar-link--pending" : ""
  }`;
}

function registerLink(
  controller: SidebarController,
  stopIndex: number,
) {
  return (node: HTMLAnchorElement | HTMLButtonElement | null) => {
    controller.linksRef.current[stopIndex] = node;
  };
}

/* A create action: a button, never a destination. */
function SidebarActionRow({
  className,
  controller,
  item,
  stopIndex,
}: SidebarRowShapeProps) {
  return (
    <button
      aria-label={item.label}
      className={className}
      data-sidebar-index={stopIndex}
      onClick={() => controller.handleActionClick(item)}
      ref={registerLink(controller, stopIndex)}
      title={item.label}
      type="button"
    >
      <ItemIcon icon={item.icon} />
      <span className="sidebar-link-label">
        {item.visibleLabel ?? item.label}
      </span>
    </button>
  );
}

/* A saved collection or showcase: a draggable wrapper with the grip, the
   keyboard cursor and the 24px Move up/down pair beside the link. */
function SidebarReorderableRow({
  active,
  className,
  controller,
  item,
  stopIndex,
}: SidebarRowShapeProps) {
  const {
    clearDrag,
    draggedRow,
    dropTarget,
    dropRow,
    handleLinkClick,
    leaveDropTarget,
    moveBounds,
    moveRow,
    startDrag,
    updateDropTarget,
  } = controller;
  const scope: RowScope = item.showcaseId != null ? "showcase" : "collection";
  const rowId = item.showcaseId ?? item.collectionId ?? "";
  const dropPlacement = dropPlacementFor(dropTarget, scope, rowId);
  const isDragging = sameRow(draggedRow, scope, rowId);
  const { canMoveDown, canMoveUp } = moveBounds(item);
  const rowClassName = `sidebar-row${
    dropPlacement ? ` sidebar-row--drop-${dropPlacement}` : ""
  }${isDragging ? " sidebar-row--dragging" : ""}`;

  function handleDrop(event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();

    const bounds = event.currentTarget.getBoundingClientRect();
    const placement =
      dropPlacement ??
      (event.clientY < bounds.top + bounds.height / 2 ? "before" : "after");

    void dropRow(scope, rowId, placement);
  }

  return (
    <div
      className={rowClassName}
      data-sidebar-index={stopIndex}
      draggable
      onDragEnd={clearDrag}
      onDragLeave={(event) => {
        // The pointer stays inside the row while it crosses a child; only a
        // real exit clears the edge marker.
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        ) {
          return;
        }

        leaveDropTarget(scope, rowId);
      }}
      onDragOver={(event) => updateDropTarget(scope, rowId, event)}
      onDragStart={(event) => startDrag(scope, rowId, event)}
      onDrop={handleDrop}
      title="Drag to reorder"
    >
      <Link
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        className={className}
        data-sidebar-index={stopIndex}
        draggable={false}
        onClick={() => handleLinkClick(item.to ?? "")}
        ref={registerLink(controller, stopIndex)}
        title={item.label}
        to={item.to ?? ""}
      >
        {/* The grip shares the item icon's own 22px slot and appears on row
            hover or focus, so the row never shifts and every icon keeps one
            column. */}
        <ItemIcon className="sidebar-ic sidebar-ic--item" icon={item.icon} />
        <ItemIcon className="sidebar-ic sidebar-ic--grip" icon="reorder" />
        <span className="sidebar-link-label">{item.label}</span>
        <RailMark item={item} />
      </Link>
      <span className="sidebar-row-moves">
        <button
          aria-label={`Move ${item.label} up`}
          className="sidebar-move-button"
          disabled={!canMoveUp}
          onClick={() => void moveRow(item, -1)}
          title={`Move ${item.label} up`}
          type="button"
        >
          ↑
        </button>
        <button
          aria-label={`Move ${item.label} down`}
          className="sidebar-move-button"
          disabled={!canMoveDown}
          onClick={() => void moveRow(item, 1)}
          title={`Move ${item.label} down`}
          type="button"
        >
          ↓
        </button>
      </span>
    </div>
  );
}

/* A plain link stays a plain link: Import / Export and a pending draft never
   shift for reordering. */
function SidebarPlainLinkRow({
  active,
  className,
  controller,
  item,
  stopIndex,
}: SidebarRowShapeProps) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      aria-label={item.ariaLabel ?? item.label}
      className={className}
      data-sidebar-index={stopIndex}
      draggable={false}
      onClick={() => controller.handleLinkClick(item.to ?? "")}
      ref={registerLink(controller, stopIndex)}
      title={item.label}
      to={item.to ?? ""}
    >
      <ItemIcon icon={item.icon} />
      <span className="sidebar-link-label">{item.label}</span>
      {item.pending ? (
        <span aria-hidden="true" className="sidebar-link-pending">
          Unsaved
        </span>
      ) : null}
      <RailMark item={item} />
    </Link>
  );
}

/* One rail row, in whichever of the three shapes the item calls for. */
export function SidebarRow({
  controller,
  item,
  pathname,
  stopIndex,
}: SidebarRowProps) {
  const active = item.type !== "action" && isItemActive(item, pathname);
  const className = linkClass(
    item,
    active,
    controller.cursorIndex,
    stopIndex,
  );

  if (item.type === "action") {
    return (
      <SidebarActionRow
        active={active}
        className={className}
        controller={controller}
        item={item}
        stopIndex={stopIndex}
      />
    );
  }

  if (isReorderableItem(item)) {
    return (
      <SidebarReorderableRow
        active={active}
        className={className}
        controller={controller}
        item={item}
        stopIndex={stopIndex}
      />
    );
  }

  return (
    <SidebarPlainLinkRow
      active={active}
      className={className}
      controller={controller}
      item={item}
      stopIndex={stopIndex}
    />
  );
}
