import type { DropPlacement } from "./reorder-ids";
import type SidebarModelTypes from "./sidebar-model-types";
import sidebarModelItemsModule from "./sidebar-model-items";

const {
    REORDER_FAILURE_MESSAGE,
    iconSvg,
    initialsOf,
    isItemActive,
    isReorderableItem,
    railIdentity,
    sidebarGroups,
  } = sidebarModelItemsModule,
  SIDEBAR_PIN_STOP = "pin",
  // One reorderable row, named by the provider's own id, in the shape both the
  // Parked focus and the failure hand-back use.
  rowTarget = function rowTarget(item: SidebarItem): RowTarget {
    if (item.showcaseId !== undefined) {
      return { id: item.showcaseId, scope: "showcase" };
    }
    return { id: item.collectionId ?? "", scope: "collection" };
  },
  isSameRow = function isSameRow(
    target: RowTarget | undefined,
    scope: RowScope,
    id: number | string,
  ): boolean {
    return target?.scope === scope && target.id === id;
  },
  // Keyboard cursor stops in DOM order: the pin in the head, then each row
  // Link/action. Move buttons stay out of the sequence: Shift+↑/↓ moves the
  // Focused row without walking into a second control per row.
  cursorStopsFor = function cursorStopsFor(
    groups: readonly SidebarGroup[],
  ): readonly CursorStop[] {
    const stops: CursorStop[] = [{ key: SIDEBAR_PIN_STOP, kind: "pin" }];

    for (const group of groups) {
      for (const item of group.items) {
        stops.push({ item, key: item.key, kind: "item" });
      }
    }

    return stops;
  },
  // The cursor opens on the current route's own row, or on the first stop when
  // The route is not one of the rail's destinations.
  activeStopIndex = function activeStopIndex(
    stops: readonly CursorStop[],
    pathname: string,
  ): number {
    const index = stops.findIndex((stop) => {
      const isReturnValue =
        stop.kind === "item" &&
        stop.item.type !== "action" &&
        isItemActive(stop.item, pathname);
      return isReturnValue;
    });

    if (index === -1) {
      return 0;
    }
    return index;
  },
  stopIndexForRow = function stopIndexForRow(
    stops: readonly CursorStop[],
    scope: RowScope,
    rowId: number | string | undefined,
  ): number {
    return stops.findIndex((stop) => {
      if (stop.kind !== "item") {
        return false;
      }
      if (scope === "showcase") {
        return stop.item.showcaseId === rowId;
      }
      return stop.item.collectionId === rowId;
    });
  },
  // The edge marker a row shows while a drag hovers it, or undefined.
  dropPlacementFor = function dropPlacementFor(
    target: SidebarDropTarget | undefined,
    scope: RowScope,
    id: number | string,
  ): DropPlacement | undefined {
    if (target && isSameRow(target, scope, id)) {
      return target.placement;
    }
    return undefined;
  },
  sidebarModelModule = {
    REORDER_FAILURE_MESSAGE,
    activeStopIndex,
    cursorStopsFor,
    dropPlacementFor,
    iconSvg,
    initialsOf,
    isItemActive,
    isReorderableItem,
    railIdentity,
    rowTarget,
    sameRow: isSameRow,
    sidebarGroups,
    stopIndexForRow,
  };

type CursorItemStop = SidebarModelTypes["CursorItemStop"];
type CursorStop = SidebarModelTypes["CursorStop"];
type IconName = SidebarModelTypes["IconName"];
type RowScope = SidebarModelTypes["RowScope"];
type RowTarget = SidebarModelTypes["RowTarget"];
type SidebarDropTarget = SidebarModelTypes["SidebarDropTarget"];
type SidebarGroup = SidebarModelTypes["SidebarGroup"];
type SidebarItem = SidebarModelTypes["SidebarItem"];

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  CursorItemStop,
  CursorStop,
  IconName,
  RowScope,
  RowTarget,
  SidebarDropTarget,
  SidebarItem,
};

export default sidebarModelModule;
