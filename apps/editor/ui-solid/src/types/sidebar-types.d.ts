declare namespace SidebarTypes {
  type IconName =
    | "banknote"
    | "catalog"
    | "grid"
    | "list"
    | "pin"
    | "plus"
    | "reorder"
    | "showcases"
    | "swap";
  type DropPlacement = "before" | "after";
  type RowScope = "collection" | "showcase";

  interface RowTarget {
    readonly scope: RowScope;
    readonly id: number | string;
  }

  interface SidebarDropTarget extends RowTarget {
    readonly placement: DropPlacement;
  }

  interface SidebarGroup {
    readonly id: string;
    readonly icon: IconName;
    readonly label: string;
    readonly items: readonly SidebarItem[];
  }

  interface SidebarItem {
    readonly actionKind?: "new-collection" | "new-showcase";
    readonly ariaLabel?: string;
    readonly collectionId?: number | string;
    readonly count?: number | string;
    readonly icon: IconName;
    readonly key: string;
    readonly label: string;
    readonly matches?: (pathname: string) => boolean;
    readonly pending?: boolean;
    readonly showcaseId?: number;
    readonly to?: string;
    readonly type?: "action";
  }

  interface CursorItemStop {
    readonly item: SidebarItem;
    readonly key: string;
    readonly kind: "item";
  }

  interface CursorPinStop {
    readonly key: "pin";
    readonly kind: "pin";
  }

  type CursorStop = CursorItemStop | CursorPinStop;
}
