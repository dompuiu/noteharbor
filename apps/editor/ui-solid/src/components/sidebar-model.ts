import type DomainTypes from "../types/domain";
import type { DropPlacement } from "../lib/sidebar-reorder";
import type { IconName } from "./sidebar-icon";
import routesModule from "../lib/routes";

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

const { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  REORDER_FAILURE_MESSAGE = "Couldn't save the new order — it was restored.",
  NEW_SHOWCASE_ITEM: SidebarItem = {
    actionKind: "new-showcase",
    icon: "plus",
    key: "new-showcase",
    label: "New showcase",
    type: "action",
  },
  NEW_COLLECTION_ITEM: SidebarItem = {
    actionKind: "new-collection",
    icon: "plus",
    key: "new-collection",
    label: "New collection",
    type: "action",
  },
  IMPORT_EXPORT_ITEM: SidebarItem = {
    icon: "swap",
    key: "import-export",
    label: "Import / Export",
    to: CATALOG_ROUTES.importExport,
  },
  ALL_NOTES_ITEM: SidebarItem = {
    icon: "list",
    key: "all-notes",
    label: "All notes",
    matches: (pathname) => pathname === CATALOG_ROUTES.allNotes,
    to: CATALOG_ROUTES.allNotes,
  },
  segmenter = new Intl.Segmenter(),
  isItemActive = function isItemActive(
    item: SidebarItem,
    pathname: string,
  ): boolean {
    if (item.matches) {
      return item.matches(pathname);
    }
    if (item.to === undefined || item.to === "") {
      return false;
    }
    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  },
  wordInitialChars = function wordInitialChars(word: string): string[] {
    return Array.from(
      segmenter.segment(word),
      (entry: Readonly<Intl.SegmentData>): string => entry.segment,
    );
  },
  wordInitials = function wordInitials(words: readonly string[]): string {
    const first = wordInitialChars(words[0]),
      last = wordInitialChars(words.at(-1) ?? "");
    if (words.length === 1) {
      return first.slice(0, 2).join("").toUpperCase();
    }
    return `${first[0]}${last[0]}`.toUpperCase();
  },
  initialsOf = function initialsOf(name?: string): string {
    const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      return "?";
    }
    return wordInitials(words);
  },
  showcaseCountLabel = function showcaseCountLabel(
    showcase: DomainTypes.Showcase,
  ): string | undefined {
    if (showcase.catalog_entry_count > 0) {
      const total = showcase.entry_count,
        owned = showcase.owned_count;
      return `${owned} / ${total}`;
    }
    if (Number.isFinite(showcase.note_count)) {
      return String(showcase.note_count);
    }
    return undefined;
  },
  railIdentity = function railIdentity(item: SidebarItem): string {
    const { count, label, showcaseId } = item;
    if (Number.isFinite(count)) {
      return String(count);
    }
    if (
      showcaseId !== undefined &&
      typeof count === "string" &&
      count.trim().length > 0
    ) {
      return count.replaceAll(/\s+/g, "");
    }
    return initialsOf(label);
  },
  isReorderableItem = function isReorderableItem(item: SidebarItem): boolean {
    const isPending = item.pending === true,
      hasSavedId =
        item.showcaseId !== undefined || item.collectionId !== undefined;
    return !isPending && hasSavedId;
  },
  isCollectionPathMatch = function isCollectionPathMatch(
    collectionId: number,
    pathname: string,
  ): boolean {
    const viewPath = CATALOG_ROUTES.collection(collectionId),
      editPath = CATALOG_ROUTES.collectionEdit(collectionId);
    return pathname === viewPath || pathname === editPath;
  },
  collectionSidebarItem = function collectionSidebarItem(
    collection: DomainTypes.Collection,
  ): SidebarItem {
    const collectionId = collection.id;
    return {
      collectionId,
      count: collection.note_count,
      icon: "banknote",
      key: `collection-${collectionId}`,
      label: collection.name,
      matches: (pathname) => isCollectionPathMatch(collectionId, pathname),
      to: CATALOG_ROUTES.collection(collectionId),
    };
  },
  draftCollectionSidebarItem =
    function draftCollectionSidebarItem(pendingCollection: {
      readonly name: string;
    }): SidebarItem {
      const draftLabel = pendingCollection.name.trim() || "Collection",
        editPath = CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID);
      return {
        ariaLabel: `Unsaved collection: ${draftLabel}`,
        collectionId: NEW_COLLECTION_ID,
        icon: "banknote",
        key: "collection-new",
        label: draftLabel,
        matches: (pathname) => pathname === editPath,
        pending: true,
        to: editPath,
      };
    },
  collectionSidebarItems = function collectionSidebarItems(
    collections: readonly DomainTypes.Collection[],
    pendingCollection: { readonly name: string } | undefined,
  ): readonly SidebarItem[] {
    const items = collections.map((collection) =>
      collectionSidebarItem(collection),
    );
    if (!pendingCollection) {
      return items;
    }
    return [...items, draftCollectionSidebarItem(pendingCollection)];
  },
  showcaseSidebarItems = function showcaseSidebarItems(
    showcases: readonly DomainTypes.Showcase[],
  ): readonly SidebarItem[] {
    return showcases.map((showcase) => {
      const item: SidebarItem = {
        count: showcaseCountLabel(showcase),
        icon: "showcases",
        key: `showcase-${showcase.id}`,
        label: showcase.name,
        matches: (pathname) =>
          pathname === SHOWCASE_ROUTES.showcase(showcase.id),
        showcaseId: showcase.id,
        to: SHOWCASE_ROUTES.showcase(showcase.id),
      };
      return item;
    });
  },
  catalogGroup = function catalogGroup(
    collections: readonly DomainTypes.Collection[],
    pendingCollection: { readonly name: string } | undefined,
  ): SidebarGroup {
    return {
      icon: "catalog",
      id: "catalog",
      items: [
        ALL_NOTES_ITEM,
        ...collectionSidebarItems(collections, pendingCollection),
        NEW_COLLECTION_ITEM,
        IMPORT_EXPORT_ITEM,
      ],
      label: "Catalog",
    };
  },
  showcaseGroup = function showcaseGroup(
    showcases: readonly DomainTypes.Showcase[],
  ): SidebarGroup {
    return {
      icon: "grid",
      id: "showcases",
      items: [...showcaseSidebarItems(showcases), NEW_SHOWCASE_ITEM],
      label: "Showcases",
    };
  },
  sidebarGroups = function sidebarGroups(options: {
    readonly collections: readonly DomainTypes.Collection[];
    readonly pendingCollection: { readonly name: string } | undefined;
    readonly showcases: readonly DomainTypes.Showcase[];
  }): readonly SidebarGroup[] {
    return [
      catalogGroup(options.collections, options.pendingCollection),
      showcaseGroup(options.showcases),
    ];
  },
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
  dropPlacementFor = function dropPlacementFor(
    target: SidebarDropTarget | undefined,
    scope: RowScope,
    id: number | string,
  ): DropPlacement | undefined {
    if (isSameRow(target, scope, id)) {
      return target?.placement;
    }
    return undefined;
  },
  sidebarModelModule = {
    REORDER_FAILURE_MESSAGE,
    dropPlacementFor,
    isItemActive,
    isReorderableItem,
    isSameRow,
    railIdentity,
    rowTarget,
    sidebarGroups,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  RowScope,
  RowTarget,
  SidebarDropTarget,
  SidebarGroup,
  SidebarItem,
};
export default sidebarModelModule;
