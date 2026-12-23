import type DomainTypes from "../types/domain";
import type { DropPlacement } from "./reorder-ids";
import routesModule from "./routes";
import showcaseTreeModule from "./showcase-tree";

// Per-destination icons, lifted from the settled layout-D prototype.
const { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  { showcaseCountLabel } = showcaseTreeModule,
  ICONS = {
    banknote:
      '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    // Section marker for Catalog: a stack of books, a hub rather than a
    // Destination. It is a Lucide glyph matching the destination icons.
    catalog:
      '<rect width="8" height="18" x="3" y="3" rx="1"/><path d="M7 3v18"/><path d="M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z"/>',
    folders:
      '<path d="M20 5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2.5a1.5 1.5 0 0 1 1.2.6l.6.8a1.5 1.5 0 0 0 1.2.6z"/><path d="M3 8.268a2 2 0 0 0-1 1.738V19a2 2 0 0 0 2 2h11a2 2 0 0 0 1.732-1"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
    // The pin holds the rail open without hover or focus. One glyph for both
    // States; the pressed state is the accent tint, not a second icon.
    pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    // The grip shown on a reorderable row's hover or focus. Three horizontal
    // Strokes read as "grab these rows".
    reorder: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    // Section marker for Showcases: a pile of pictures so each row reads as a
    // Showcase. It is a Lucide glyph matching the destination icons.
    showcases:
      '<path d="m22 11-1.296-1.296a2.4 2.4 0 0 0-3.408 0L11 16"/><path d="M4 8a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2"/><circle cx="13" cy="7" r="1" fill="currentColor"/><rect x="8" y="2" width="14" height="14" rx="2"/>',
    swap: '<path d="M7.5 4.5v13M7.5 4.5 4.6 7.6M7.5 4.5l2.9 3.1M16.5 19.5v-13M16.5 19.5l2.9-3.1M16.5 19.5l-2.9-3.1"/>',
  } as const,
  SIDEBAR_PIN_STOP = "pin",
  // Every reorder path hands the new id order to the provider, which paints the
  // Server's order. A rejection therefore leaves the visible rows where they
  // Were, and one message reports that instead of letting the revert pass as
  // "the app ignored me".
  REORDER_FAILURE_MESSAGE = "Couldn't save the new order — it was restored.",
  ALL_NOTES_ITEM: SidebarItem = {
    icon: "list",
    key: "all-notes",
    label: "All notes",
    // A destination, not a collection mode: only its exact route highlights it.
    matches: (pathname) => pathname === CATALOG_ROUTES.allNotes,
    to: CATALOG_ROUTES.allNotes,
  },
  IMPORT_EXPORT_ITEM: SidebarItem = {
    icon: "swap",
    key: "import-export",
    label: "Import / Export",
    to: CATALOG_ROUTES.importExport,
  },
  NEW_COLLECTION_ITEM: SidebarItem = {
    actionKind: "new-collection",
    icon: "plus",
    key: "new-collection",
    label: "New collection",
    type: "action",
  },
  NEW_SHOWCASE_ITEM: SidebarItem = {
    actionKind: "new-showcase",
    icon: "plus",
    key: "new-showcase",
    label: "New showcase",
    type: "action",
  },
  iconSvg = function iconSvg(icon: IconName): string {
    return ICONS[icon];
  },
  isItemActive = function isItemActive(
    item: SidebarItem,
    pathname: string,
  ): boolean {
    if (item.matches) {
      return item.matches(pathname);
    }

    if (item.to === undefined || item.to.length === 0) {
      return false;
    }

    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  },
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
  // The collapsed rail's second line of identity. A collection or showcase row
  // Shows its loaded note count, in tabular figures so the marks line up; a row
  // With no count (a draft, or a list payload without the field) falls back to
  // The name's two-character initials so no row is anonymous.
  initialsOf = function initialsOf(name?: string): string {
    const words = (name ?? "").trim().split(/\s+/).filter(Boolean);

    // A blank name still gets a mark; it never renders an empty link.
    if (words.length === 0) {
      return "?";
    }

    {
      const [firstWord] = words,
        // eslint-disable-next-line unicorn/prefer-spread -- Array.from avoids the string spread warning
        first = Array.from(firstWord);

      if (words.length === 1) {
        return first.slice(0, 2).join("").toUpperCase();
      }

      {
        const lastWord = words.at(-1) ?? "",
          // eslint-disable-next-line unicorn/prefer-spread -- Array.from avoids the string spread warning
          last = Array.from(lastWord);

        return `${first[0]}${last[0]}`.toUpperCase();
      }
    }
  },
  railIdentity = function railIdentity(item: SidebarItem): string {
    if (Number.isFinite(item.count)) {
      return String(item.count);
    }

    // A catalog row counts owned over total entries; the collapsed mark drops
    // The spaces so the fraction fits the same slot as a note count. Only a
    // Showcase label is a string here; a collection's count stays numeric (or
    // Falls back to initials when its payload omitted one).
    if (
      item.showcaseId !== undefined &&
      typeof item.count === "string" &&
      item.count.trim()
    ) {
      return item.count.replaceAll(/\s+/g, "");
    }

    return initialsOf(item.label);
  },
  // A saved collection or showcase row is the only reorderable unit. Drafts are
  // Display-only; destinations and actions are not part of an order.
  isReorderableItem = function isReorderableItem(item: SidebarItem): boolean {
    if (item.pending === true) {
      return false;
    }

    return item.showcaseId !== undefined || item.collectionId !== undefined;
  },
  // The collection rows sit inside the Catalog group, above Import / Export.
  // A collection row stays highlighted in both of its modes: view and edit are
  // Siblings under the collection. A pending (not-yet-saved) collection renders
  // As a draft row that vanishes on Cancel or on leaving its route.
  collectionSidebarItems = function collectionSidebarItems(
    collections: readonly DomainTypes.Collection[],
    pendingCollection: { readonly name: string } | undefined,
  ): readonly SidebarItem[] {
    const items: SidebarItem[] = collections.map(
      (collection: DomainTypes.Collection) => {
        const returnValue: SidebarItem = {
          collectionId: collection.id,
          count: collection.note_count,
          icon: "banknote",
          key: `collection-${collection.id}`,
          label: collection.name,
          matches: (pathname) => {
            const isReturnValue =
              pathname === CATALOG_ROUTES.collection(collection.id) ||
              pathname === CATALOG_ROUTES.collectionEdit(collection.id);
            return isReturnValue;
          },
          to: CATALOG_ROUTES.collection(collection.id),
        };
        return returnValue;
      },
    );

    if (pendingCollection) {
      const draftLabel = pendingCollection.name.trim() || "Collection";

      items.push({
        ariaLabel: `Unsaved collection: ${draftLabel}`,
        collectionId: NEW_COLLECTION_ID,
        icon: "banknote",
        key: "collection-new",
        label: draftLabel,
        matches: (pathname) =>
          pathname === CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
        pending: true,
        to: CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      });
    }

    return items;
  },
  // The showcase rows, then the create action, hang off the Showcases group.
  showcaseSidebarItems = function showcaseSidebarItems(
    showcases: readonly DomainTypes.Showcase[],
  ): readonly SidebarItem[] {
    return showcases.map((showcase: DomainTypes.Showcase) => {
      const returnValue: SidebarItem = {
        // No new fetch from the rail: only a count the list payload already
        // Carries reaches the collapsed mark. A catalog showcase paints
        // Owned / entry_count; a presentation-only one keeps its note count.
        count: showcaseCountLabel(showcase),
        icon: "showcases",
        key: `showcase-${showcase.id}`,
        label: showcase.name,
        matches: (pathname) =>
          pathname === SHOWCASE_ROUTES.showcase(showcase.id),
        showcaseId: showcase.id,
        to: SHOWCASE_ROUTES.showcase(showcase.id),
      };
      return returnValue;
    });
  },
  sidebarGroups = function sidebarGroups({
    collections,
    pendingCollection,
    showcases,
  }: {
    readonly collections: readonly DomainTypes.Collection[];
    readonly pendingCollection: { readonly name: string } | undefined;
    readonly showcases: readonly DomainTypes.Showcase[];
  }): readonly SidebarGroup[] {
    return [
      {
        icon: "catalog",
        id: "catalog",
        items: [
          ALL_NOTES_ITEM,
          ...collectionSidebarItems(collections, pendingCollection),
          NEW_COLLECTION_ITEM,
          IMPORT_EXPORT_ITEM,
        ],
        label: "Catalog",
      },
      {
        icon: "grid",
        id: "showcases",
        items: [...showcaseSidebarItems(showcases), NEW_SHOWCASE_ITEM],
        label: "Showcases",
      },
    ];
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

type IconName = keyof typeof ICONS;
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
