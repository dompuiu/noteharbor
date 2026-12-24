import { expect, test } from "vitest";
import sidebarModelModule, {
  type CursorStop,
  type SidebarItem,
} from "../../src/lib/sidebar-model";
import fixturesModule from "../support/fixtures";

const {
    activeStopIndex,
    cursorStopsFor,
    dropPlacementFor,
    isItemActive,
    isReorderableItem,
    railIdentity,
    rowTarget,
    sameRow,
    sidebarGroups,
    stopIndexForRow,
  } = sidebarModelModule,
  { makeCollection, makeShowcase } = fixturesModule,
  stopKey = function stopKey(stop: CursorStop): string {
    if (stop.kind === "item") {
      return stop.item.key;
    }
    return stop.key;
  },
  MISMATCHED_COLLECTION_ID = 3,
  ARCHIVE_COLLECTION_STOP_INDEX = 3,
  SHOWCASE_TWO_ID = 11,
  SHOWCASE_TWO_STOP_INDEX = 7,
  collections = [
    makeCollection({ id: 1, name: "Default", note_count: 4 }),
    makeCollection({ id: 2, name: "Archive", note_count: 0 }),
  ],
  showcases = [
    makeShowcase({ id: 10, name: "Show One", note_count: 3 }),
    makeShowcase({ id: 11, name: "Show Two", note_count: 0 }),
  ],
  collectionItem: SidebarItem = {
    icon: "banknote",
    key: "collection-1",
    label: "Default",
    to: "/catalog/collections/1/view",
  },
  countIdentity: SidebarItem = {
    count: 4,
    icon: "banknote",
    key: "a",
    label: "Default",
  },
  showcaseCountIdentity: SidebarItem = {
    count: "2 / 7",
    icon: "showcases",
    key: "b",
    label: "Show One",
    showcaseId: 10,
  },
  initialsIdentity: SidebarItem = {
    count: undefined,
    icon: "banknote",
    key: "c",
    label: "Default",
  },
  reorderableCollection: SidebarItem = {
    collectionId: 1,
    icon: "banknote",
    key: "a",
    label: "A",
  },
  reorderableShowcase: SidebarItem = {
    icon: "showcases",
    key: "b",
    label: "B",
    showcaseId: 2,
  },
  pendingCollectionItem: SidebarItem = {
    collectionId: "new",
    icon: "banknote",
    key: "c",
    label: "C",
    pending: true,
  },
  swapItem: SidebarItem = { icon: "swap", key: "d", label: "D" },
  catalogLabels = [
    "All notes",
    "Default",
    "Archive",
    "New collection",
    "Import / Export",
  ],
  showcaseLabels = ["Show One", "Show Two", "New showcase"],
  cursorStops = function cursorStops(): ReturnType<typeof cursorStopsFor> {
    return cursorStopsFor(
      sidebarGroups({ collections, pendingCollection: undefined, showcases }),
    );
  },
  registerRailIdentityTest = function registerRailIdentityTest(): void {
    test("prefers a count, then a showcase's fraction, then initials", () => {
      expect.hasAssertions();
      expect(railIdentity(countIdentity)).toBe("4");
      expect(railIdentity(showcaseCountIdentity)).toBe("2/7");
      expect(railIdentity(initialsIdentity)).toBe("DE");
    });
  },
  registerItemActiveTests = function registerItemActiveTests(): void {
    test("matches the route and its children, not a sibling route", () => {
      expect.hasAssertions();
      expect(isItemActive(collectionItem, "/catalog/collections/1/view")).toBe(
        true,
      );
      expect(
        isItemActive(collectionItem, "/catalog/collections/1/view/extra"),
      ).toBe(true);
      expect(isItemActive(collectionItem, "/catalog/collections/10/view")).toBe(
        false,
      );
    });
  },
  registerCustomItemMatcherTest =
    function registerCustomItemMatcherTest(): void {
      test("uses a custom matcher when the item has one", () => {
        expect.hasAssertions();
        expect(
          isItemActive(
            {
              ...collectionItem,
              matches: (pathname) => pathname === "/elsewhere",
            },
            "/elsewhere",
          ),
        ).toBe(true);
      });
    },
  registerRoutelessItemTest = function registerRoutelessItemTest(): void {
    test("never matches an item without a route", () => {
      expect.hasAssertions();
      expect(
        isItemActive({ icon: "plus", key: "new", label: "New" }, "/anything"),
      ).toBe(false);
    });
  },
  registerReorderableItemTest = function registerReorderableItemTest(): void {
    test("accepts saved collection and showcase rows only", () => {
      expect.hasAssertions();
      expect(isReorderableItem(reorderableCollection)).toBe(true);
      expect(isReorderableItem(reorderableShowcase)).toBe(true);
      expect(isReorderableItem(pendingCollectionItem)).toBe(false);
      expect(isReorderableItem(swapItem)).toBe(false);
    });
  },
  registerRowTargetTest = function registerRowTargetTest(): void {
    test("names a row by scope and provider id", () => {
      expect.hasAssertions();
      expect(
        rowTarget({ icon: "showcases", key: "a", label: "A", showcaseId: 10 }),
      ).toStrictEqual({ id: 10, scope: "showcase" });
      expect(
        rowTarget({ collectionId: 2, icon: "banknote", key: "b", label: "B" }),
      ).toStrictEqual({ id: 2, scope: "collection" });
    });
  },
  registerSameRowTest = function registerSameRowTest(): void {
    test("matches both the scope and the id", () => {
      expect.hasAssertions();

      const target = { id: 2, scope: "collection" as const };

      expect(sameRow(target, "collection", 2)).toBe(true);
      expect(sameRow(target, "showcase", 2)).toBe(false);
      expect(sameRow(target, "collection", MISMATCHED_COLLECTION_ID)).toBe(
        false,
      );
      expect(sameRow(undefined, "collection", 2)).toBe(false);
    });
  },
  registerCatalogGroupsTest = function registerCatalogGroupsTest(): void {
    test("puts All notes, collections, the create action and Import / Export in Catalog", () => {
      expect.hasAssertions();

      const [catalog] = sidebarGroups({
        collections,
        pendingCollection: undefined,
        showcases,
      });

      expect(catalog.items.map((item) => item.label)).toStrictEqual(
        catalogLabels,
      );
    });
  },
  pendingGroups = sidebarGroups({
    collections,
    pendingCollection: { name: "  " },
    showcases,
  }),
  registerPendingCollectionGroupsTest =
    function registerPendingCollectionGroupsTest(): void {
      test("adds a pending collection as a draft row and lists showcases after", () => {
        expect.hasAssertions();
        expect(pendingGroups[0].items.map((item) => item.label)).toContain(
          "Collection",
        );
        expect(
          pendingGroups[0].items.find((item) => item.key === "collection-new")
            ?.ariaLabel,
        ).toBe("Unsaved collection: Collection");
        expect(pendingGroups[1].items.map((item) => item.label)).toStrictEqual(
          showcaseLabels,
        );
      });
    },
  registerCursorStopOrderTest = function registerCursorStopOrderTest(): void {
    test("starts at the pin and then walks every row in order", () => {
      expect.hasAssertions();

      const stops = cursorStops();

      expect(stops[0].kind).toBe("pin");
      expect(stops.slice(1).map((stop) => stopKey(stop))).toStrictEqual([
        "all-notes",
        "collection-1",
        "collection-2",
        "new-collection",
        "import-export",
        "showcase-10",
        "showcase-11",
        "new-showcase",
      ]);
    });
  },
  registerActiveStopTest = function registerActiveStopTest(): void {
    test("opens on the current route and falls back to the first stop", () => {
      expect.hasAssertions();

      const stops = cursorStops();

      expect(activeStopIndex(stops, "/catalog/collections/2/view")).toBe(
        ARCHIVE_COLLECTION_STOP_INDEX,
      );
      expect(activeStopIndex(stops, "/nowhere")).toBe(0);
    });
  },
  registerStopIndexTest = function registerStopIndexTest(): void {
    test("finds a row's stop by id and scope", () => {
      expect.hasAssertions();

      const stops = cursorStops();

      expect(stopIndexForRow(stops, "collection", 2)).toBe(
        ARCHIVE_COLLECTION_STOP_INDEX,
      );
      expect(stopIndexForRow(stops, "showcase", SHOWCASE_TWO_ID)).toBe(
        SHOWCASE_TWO_STOP_INDEX,
      );
      expect(stopIndexForRow(stops, "showcase", 2)).toBe(-1);
    });
  },
  registerDropPlacementTest = function registerDropPlacementTest(): void {
    test("shows the edge only on the hovered row", () => {
      expect.hasAssertions();

      const target = {
        id: 2,
        placement: "before" as const,
        scope: "collection" as const,
      };

      expect(dropPlacementFor(target, "collection", 2)).toBe("before");
      expect(dropPlacementFor(target, "collection", 1)).toBeUndefined();
      expect(dropPlacementFor(target, "showcase", 2)).toBeUndefined();
      expect(dropPlacementFor(undefined, "collection", 2)).toBeUndefined();
    });
  },
  support = {
    registerActiveStopTest,
    registerCatalogGroupsTest,
    registerCursorStopOrderTest,
    registerCustomItemMatcherTest,
    registerDropPlacementTest,
    registerItemActiveTests,
    registerPendingCollectionGroupsTest,
    registerRailIdentityTest,
    registerReorderableItemTest,
    registerRoutelessItemTest,
    registerRowTargetTest,
    registerSameRowTest,
    registerStopIndexTest,
  };
export default support;
