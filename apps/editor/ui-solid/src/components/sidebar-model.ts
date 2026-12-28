import type DomainTypes from "../types/domain";
import type { IconName } from "./sidebar-icon";
import routesModule from "../lib/routes";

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

const { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  REORDER_FAILURE_MESSAGE = "Couldn't save the new order — it was restored.",
  ALL_NOTES_ITEM: SidebarItem = {
    icon: "list",
    key: "all-notes",
    label: "All notes",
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
    if (Number.isFinite(item.count)) {
      return String(item.count);
    }
    if (
      item.showcaseId !== undefined &&
      typeof item.count === "string" &&
      item.count.trim()
    ) {
      return item.count.replaceAll(/\s+/g, "");
    }
    return initialsOf(item.label);
  },
  isReorderableItem = function isReorderableItem(item: SidebarItem): boolean {
    if (item.pending === true) {
      return false;
    }
    return item.showcaseId !== undefined || item.collectionId !== undefined;
  },
  isCollectionPathMatch = function isCollectionPathMatch(
    collectionId: number,
    pathname: string,
  ): boolean {
    return (
      pathname === CATALOG_ROUTES.collection(collectionId) ||
      pathname === CATALOG_ROUTES.collectionEdit(collectionId)
    );
  },
  collectionSidebarItem = function collectionSidebarItem(
    collection: DomainTypes.Collection,
  ): SidebarItem {
    return {
      collectionId: collection.id,
      count: collection.note_count,
      icon: "banknote",
      key: `collection-${collection.id}`,
      label: collection.name,
      matches: (pathname) => isCollectionPathMatch(collection.id, pathname),
      to: CATALOG_ROUTES.collection(collection.id),
    };
  },
  draftCollectionSidebarItem =
    function draftCollectionSidebarItem(pendingCollection: {
      readonly name: string;
    }): SidebarItem {
      const draftLabel = pendingCollection.name.trim() || "Collection";
      return {
        ariaLabel: `Unsaved collection: ${draftLabel}`,
        collectionId: NEW_COLLECTION_ID,
        icon: "banknote",
        key: "collection-new",
        label: draftLabel,
        matches: (pathname) =>
          pathname === CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
        pending: true,
        to: CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      };
    },
  collectionSidebarItems = function collectionSidebarItems(
    collections: readonly DomainTypes.Collection[],
    pendingCollection: { readonly name: string } | undefined,
  ): readonly SidebarItem[] {
    const items = collections.map((collection) =>
      collectionSidebarItem(collection),
    );
    if (pendingCollection) {
      items.push(draftCollectionSidebarItem(pendingCollection));
    }
    return items;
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
  sidebarModelModule = {
    REORDER_FAILURE_MESSAGE,
    isItemActive,
    isReorderableItem,
    railIdentity,
    rowTarget,
    sidebarGroups,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { RowScope, SidebarGroup, SidebarItem };
export default sidebarModelModule;
