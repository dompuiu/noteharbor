import sidebarModelModule, {
  type RowScope,
  type SidebarItem,
} from "../lib/sidebar-model";
import type { JSX } from "react";
import { Link } from "react-router-dom";
import chooseLazy from "../lib/choose-lazy";
import reorderIdsModule from "../lib/reorder-ids";
import sidebarIconModule from "./sidebar-icon";
import type useSidebarController from "../lib/use-sidebar-controller";

type SidebarController = Readonly<
  Omit<
    ReturnType<typeof useSidebarController>,
    "linksRef" | "navRef" | "stopIndexByKey"
  >
> & {
  readonly linksRef: LockedReferenceObject<
    readonly (LockedHTMLElement | null)[]
  >;
  readonly navRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly stopIndexByKey: Readonly<Map<string, number>>;
};

interface SidebarRowProperties {
  readonly controller: SidebarController;
  readonly item: SidebarItem;
  /** The item's position in the rail's cursor sequence. */
  readonly stopIndex: number;
  readonly pathname: string;
}

type SidebarRowShapeProperties = Readonly<
  Omit<SidebarRowProperties, "pathname">
> & { readonly active: boolean; readonly elementClass: string };

// The link classes for one row: the active route, the keyboard cursor, the
// Create actions and a pending draft each add their own marker.
const { ItemIcon, RailMark } = sidebarIconModule,
  { dropPlacementFor, isItemActive, isReorderableItem, sameRow } =
    sidebarModelModule,
  { dropPlacementAt } = reorderIdsModule,
  linkClass = function linkClass(
    item: SidebarItem,
    isActive: boolean,
    {
      cursorIndex,
      stopIndex,
    }: { readonly cursorIndex: number | undefined; readonly stopIndex: number },
  ): string {
    let text = "sidebar-link";
    if (isActive) {
      text += " sidebar-link--active";
    }
    if (cursorIndex === stopIndex) {
      text += " sidebar-link--cursor";
    }
    if (item.type === "action") {
      text += " sidebar-link--action";
    }
    if (item.pending === true) {
      text += " sidebar-link--pending";
    }
    return text;
  },
  ariaCurrentFor = function ariaCurrentFor(
    isActive: boolean,
  ): "page" | undefined {
    if (isActive) {
      return "page";
    }
    return undefined;
  },
  rowClassNameFor = function rowClassNameFor(
    dropPlacement: ReturnType<typeof dropPlacementFor>,
    isDragging: boolean,
  ): string {
    let suffix = "";
    if (dropPlacement) {
      suffix += ` sidebar-row--drop-${dropPlacement}`;
    }
    if (isDragging) {
      suffix += " sidebar-row--dragging";
    }
    return `sidebar-row${suffix}`;
  },
  registerLink = function registerLink(
    controller: SidebarController,
    stopIndex: number,
  ) {
    return (
      node: LockedHTMLAnchorElement | LockedHTMLButtonElement | null,
    ): void => {
      Reflect.set(controller.linksRef.current, stopIndex, node);
    };
  },
  /* A create action: a button, never a destination. */
  SidebarActionRow = function SidebarActionRow({
    elementClass,
    controller,
    item,
    stopIndex,
  }: SidebarRowShapeProperties): JSX.Element {
    return (
      <button
        aria-label={item.label}
        className={elementClass}
        data-sidebar-index={stopIndex}
        onClick={() => {
          controller.handleActionClick(item);
        }}
        ref={registerLink(controller, stopIndex)}
        title={item.label}
        type="button"
      >
        <ItemIcon icon={item.icon} />
        <span className="sidebar-link-label">{item.label}</span>
      </button>
    );
  },
  /* A saved collection or showcase: a draggable wrapper with the grip, the
keyboard cursor and the 24px Move up/down pair beside the link. */
  SidebarReorderableRow = function SidebarReorderableRow({
    active,
    elementClass,
    controller,
    item,
    stopIndex,
  }: SidebarRowShapeProperties): JSX.Element {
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
      } = controller,
      scope: RowScope = chooseLazy(
        item.showcaseId !== undefined,
        () => "showcase",
        () => "collection",
      ),
      rowId = item.showcaseId ?? item.collectionId ?? "",
      dropPlacement = dropPlacementFor(dropTarget, scope, rowId),
      isDragging = sameRow(draggedRow, scope, rowId),
      { canMoveDown, canMoveUp } = moveBounds(item),
      rowClassName = rowClassNameFor(dropPlacement, isDragging),
      resolvedAriaCurrent = ariaCurrentFor(active),
      handleDrop = function handleDrop(
        event: LockedReactDragEvent<LockedHTMLDivElement>,
      ): void {
        event.preventDefault();

        void dropRow(
          scope,
          rowId,
          dropPlacement ?? dropPlacementAt(event, event.currentTarget),
        );
      };

    return (
      <div
        className={rowClassName}
        data-sidebar-index={stopIndex}
        draggable
        onDragEnd={clearDrag}
        onDragLeave={(event: LockedReactDragEvent<LockedHTMLDivElement>) => {
          // The pointer stays inside the row while it crosses a child; only a
          // Real exit clears the edge marker.
          if (
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
          ) {
            return;
          }

          leaveDropTarget(scope, rowId);
        }}
        onDragOver={(event: LockedReactDragEvent<LockedHTMLDivElement>) => {
          updateDropTarget(scope, rowId, event);
        }}
        onDragStart={(event: LockedReactDragEvent<LockedHTMLDivElement>) => {
          startDrag(scope, rowId, event);
        }}
        onDrop={handleDrop}
        title="Drag to reorder"
      >
        <Link
          aria-current={resolvedAriaCurrent}
          aria-label={item.label}
          className={elementClass}
          data-sidebar-index={stopIndex}
          draggable={false}
          onClick={() => {
            handleLinkClick(item.to ?? "");
          }}
          ref={registerLink(controller, stopIndex)}
          title={item.label}
          to={item.to ?? ""}
        >
          {/* The grip shares the item icon's own 22px slot and appears on row
            hover or focus, so the row never shifts and every icon keeps one
            column. */}
          <ItemIcon
            elementClass="sidebar-ic sidebar-ic--item"
            icon={item.icon}
          />
          <ItemIcon elementClass="sidebar-ic sidebar-ic--grip" icon="reorder" />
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
  },
  /* A plain link stays a plain link: Import / Export and a pending draft never
shift for reordering. */
  SidebarPlainLinkRow = function SidebarPlainLinkRow({
    active,
    elementClass,
    controller,
    item,
    stopIndex,
  }: SidebarRowShapeProperties): JSX.Element {
    const resolvedAriaCurrent = ariaCurrentFor(active);
    return (
      <Link
        aria-current={resolvedAriaCurrent}
        aria-label={item.ariaLabel ?? item.label}
        className={elementClass}
        data-sidebar-index={stopIndex}
        draggable={false}
        onClick={() => {
          controller.handleLinkClick(item.to ?? "");
        }}
        ref={registerLink(controller, stopIndex)}
        title={item.label}
        to={item.to ?? ""}
      >
        <ItemIcon icon={item.icon} />
        <span className="sidebar-link-label">{item.label}</span>
        {Boolean(item.pending) && (
          <span aria-hidden="true" className="sidebar-link-pending">
            Unsaved
          </span>
        )}
        <RailMark item={item} />
      </Link>
    );
  },
  /* One rail row, in whichever of the three shapes the item calls for. */
  SidebarRow = function SidebarRow({
    controller,
    item,
    pathname,
    stopIndex,
  }: SidebarRowProperties): JSX.Element {
    const active = item.type !== "action" && isItemActive(item, pathname),
      elementClass = linkClass(item, active, {
        cursorIndex: controller.cursorIndex,
        stopIndex,
      });

    if (item.type === "action") {
      return (
        <SidebarActionRow
          active={active}
          elementClass={elementClass}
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
          elementClass={elementClass}
          controller={controller}
          item={item}
          stopIndex={stopIndex}
        />
      );
    }

    return (
      <SidebarPlainLinkRow
        active={active}
        elementClass={elementClass}
        controller={controller}
        item={item}
        stopIndex={stopIndex}
      />
    );
  };

export default SidebarRow;
