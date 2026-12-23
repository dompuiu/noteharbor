import type { DropPlacement } from "./reorder-ids";

type IconName =
  | "banknote"
  | "catalog"
  | "folders"
  | "grid"
  | "list"
  | "pin"
  | "plus"
  | "reorder"
  | "showcases"
  | "swap";

type RowScope = "collection" | "showcase";

interface RowTarget {
  readonly scope: RowScope;
  readonly id: number | string;
}

interface SidebarItem {
  readonly icon: IconName;
  readonly key: string;
  readonly label: string;
  readonly to?: string;
  readonly ariaLabel?: string;
  readonly count?: number | string;
  readonly matches?: (pathname: string) => boolean;
  readonly collectionId?: number | string;
  readonly showcaseId?: number;
  readonly pending?: boolean;
  readonly type?: "action";
  readonly actionKind?: "new-collection" | "new-showcase";
}

interface SidebarGroup {
  readonly id: string;
  readonly icon: IconName;
  readonly label: string;
  readonly items: readonly SidebarItem[];
}

interface CursorItemStop {
  readonly kind: "item";
  readonly item: SidebarItem;
  readonly key: string;
}

interface CursorPinStop {
  readonly kind: "pin";
  readonly key: string;
}

type CursorStop = CursorItemStop | CursorPinStop;

interface SidebarDropTarget extends RowTarget {
  readonly placement: DropPlacement;
}

export default interface SidebarModelTypes {
  readonly CursorItemStop: CursorItemStop;
  readonly CursorPinStop: CursorPinStop;
  readonly CursorStop: CursorStop;
  readonly IconName: IconName;
  readonly RowScope: RowScope;
  readonly RowTarget: RowTarget;
  readonly SidebarDropTarget: SidebarDropTarget;
  readonly SidebarGroup: SidebarGroup;
  readonly SidebarItem: SidebarItem;
}
