/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects -- Sidebar model cases assert grouped rows and labels together. */
import { describe, expect, test } from "vitest";
import sidebarModelModule, {
  type SidebarGroup,
  type SidebarItem,
} from "../src/components/sidebar-model";
import fixturesModule from "./support/fixtures";
import sidebarMarkupModule from "../src/components/sidebar-markup";
import sidebarReorderModule from "../src/lib/sidebar-reorder";

const {
    activeStopIndex,
    cursorStopsFor,
    isItemActive,
    isReorderableItem,
    railIdentity,
    rowTarget,
    sidebarGroups,
  } = sidebarModelModule,
  { droppedOrder, steppedOrder } = sidebarReorderModule,
  { pressedFor, pinTitleFor } = sidebarMarkupModule,
  { makeCollection, makeShowcase } = fixturesModule,
  COLLECTION_ID = 2,
  SHOWCASE_ID = 3,
  UNKNOWN_ID = 99,
  EXPECTED_COLLECTION_STOP = 2,
  THIRD_RECORD_ID = 3,
  runItemActive = function runItemActive(): void {
    const plainItem: SidebarItem = {
        icon: "list",
        key: "plain",
        label: "Plain",
        to: "/catalog/all-notes",
      },
      matchingItem: SidebarItem = {
        icon: "list",
        key: "matching",
        label: "Matching",
        matches: (pathname) => pathname === "/custom",
      };

    expect(isItemActive(plainItem, "/catalog/all-notes")).toBe(true);
    expect(isItemActive(plainItem, "/catalog/all-notes#x")).toBe(false);
    expect(isItemActive(plainItem, "/other")).toBe(false);
    expect(isItemActive(matchingItem, "/custom")).toBe(true);
    expect(isItemActive(matchingItem, "/custom/child")).toBe(false);
    expect(
      isItemActive({ icon: "list", key: "empty", label: "Empty", to: "" }, "/"),
    ).toBe(false);
    expect(
      isItemActive({ icon: "list", key: "none", label: "None" }, "/"),
    ).toBe(false);
  },
  runRailIdentity = function runRailIdentity(): void {
    expect(
      railIdentity({ count: 4, icon: "list", key: "a", label: "Default" }),
    ).toBe("4");
    expect(
      railIdentity({
        count: "1 / 2",
        icon: "showcases",
        key: "b",
        label: "Summer",
        showcaseId: SHOWCASE_ID,
      }),
    ).toBe("1/2");
    expect(
      railIdentity({
        count: " ",
        icon: "showcases",
        key: "c",
        label: "My Showcase",
        showcaseId: SHOWCASE_ID,
      }),
    ).toBe("MS");
    expect(railIdentity({ icon: "banknote", key: "d", label: "Archive" })).toBe(
      "AR",
    );
    expect(railIdentity({ icon: "list", key: "e", label: "" })).toBe("?");
  },
  runReorderableAndTargets = function runReorderableAndTargets(): void {
    const showcaseItem: SidebarItem = {
        icon: "showcases",
        key: "showcase",
        label: "Summer",
        showcaseId: SHOWCASE_ID,
      },
      collectionItem: SidebarItem = {
        collectionId: COLLECTION_ID,
        icon: "banknote",
        key: "collection",
        label: "Default",
      };

    expect(isReorderableItem(showcaseItem)).toBe(true);
    expect(isReorderableItem(collectionItem)).toBe(true);
    expect(isReorderableItem({ ...collectionItem, pending: true })).toBe(false);
    expect(rowTarget(showcaseItem)).toStrictEqual({
      id: SHOWCASE_ID,
      scope: "showcase",
    });
    expect(rowTarget(collectionItem)).toStrictEqual({
      id: COLLECTION_ID,
      scope: "collection",
    });
  },
  findItem = function findItem(
    groups: readonly SidebarGroup[],
    key: string,
  ): SidebarItem | undefined {
    for (const group of groups) {
      for (const item of group.items) {
        if (item.key === key) {
          return item;
        }
      }
    }
    return undefined;
  },
  runGroups = function runGroups(): void {
    const groups = sidebarGroups({
        collections: [makeCollection({ id: 5, name: "Default" })],
        pendingCollection: { name: "  " },
        showcases: [
          makeShowcase({
            catalog_entry_count: 2,
            entry_count: 4,
            id: SHOWCASE_ID,
            name: "Summer",
            note_count: 9,
            owned_count: 3,
          }),
          makeShowcase({
            catalog_entry_count: 0,
            id: 4,
            name: "Empty Count",
            note_count: Number.NaN,
          }),
        ],
      }),
      pendingItem = findItem(groups, "collection-new"),
      showcaseItem = findItem(groups, "showcase-3");

    expect(pendingItem?.label).toBe("Collection");
    expect(pendingItem?.matches?.("/catalog/collections/new/edit")).toBe(true);
    expect(showcaseItem?.count).toBe("3 / 4");
    expect(findItem(groups, "showcase-4")?.count).toBeUndefined();
    expect(showcaseItem?.matches?.("/portfolio/showcases/3/view")).toBe(true);
    expect(showcaseItem?.matches?.("/portfolio/showcases/other/view")).toBe(
      false,
    );
    expect(findItem(groups, "showcase-4")?.label).toBe("Empty Count");

    {
      const stops = cursorStopsFor(groups);

      expect(activeStopIndex(stops, "/catalog/collections/5/view")).toBe(
        EXPECTED_COLLECTION_STOP,
      );
      expect(activeStopIndex(stops, "/unmatched")).toBe(0);
    }

    {
      const namedGroups = sidebarGroups({
        collections: [],
        pendingCollection: { name: "Draft" },
        showcases: [makeShowcase({ id: 6, name: "Six", note_count: 7 })],
      });

      expect(findItem(namedGroups, "collection-new")?.label).toBe("Draft");
      expect(findItem(namedGroups, "showcase-6")?.count).toBe("7");
    }
  },
  runReorderBounds = function runReorderBounds(): void {
    const records = [{ id: 1 }, { id: 2 }];

    expect(steppedOrder(records, 1, { direction: -1 })).toBeUndefined();
    expect(steppedOrder(records, 2, { direction: 1 })).toBeUndefined();
    expect(steppedOrder(records, UNKNOWN_ID, { direction: 1 })).toBeUndefined();
    expect(steppedOrder(records, 1, { direction: 1 })).toStrictEqual([2, 1]);
    expect(
      steppedOrder(records, 1, { direction: 1, jump: true }),
    ).toStrictEqual([2, 1]);
    expect(
      steppedOrder(records, 2, { direction: -1, jump: true }),
    ).toStrictEqual([2, 1]);
    expect(
      droppedOrder(records, {
        draggedId: undefined,
        placement: "before",
        targetId: 2,
      }),
    ).toBeUndefined();
    expect(
      droppedOrder(records, {
        draggedId: 1,
        placement: "before",
        targetId: UNKNOWN_ID,
      }),
    ).toBeUndefined();
    expect(
      droppedOrder(records, {
        draggedId: 1,
        placement: "after",
        targetId: 2,
      }),
    ).toStrictEqual([2, 1]);
    expect(
      droppedOrder([{ id: 1 }, { id: 2 }, { id: THIRD_RECORD_ID }], {
        draggedId: 2,
        placement: "before",
        targetId: 1,
      }),
    ).toStrictEqual([2, 1, THIRD_RECORD_ID]);
    expect(
      droppedOrder(records, {
        draggedId: 1,
        placement: "before",
        targetId: 1,
      }),
    ).toBeUndefined();
  },
  runMarkup = function runMarkup(): void {
    expect(pressedFor(true)).toBe("true");
    expect(pressedFor(false)).toBe("false");
    expect(pinTitleFor(true)).toBe("Unpin sidebar");
    expect(pinTitleFor(false)).toBe("Pin sidebar");
  };

describe("sidebar model", () => {
  test("matches links by exact path or prefix and custom matcher", () => {
    expect.hasAssertions();

    runItemActive();
  });

  test("derives rail identities from counts and initials", () => {
    expect.hasAssertions();

    runRailIdentity();
  });

  test("classifies reorderable rows and their targets", () => {
    expect.hasAssertions();

    runReorderableAndTargets();
  });

  test("groups collections, drafts, and showcases with labels", () => {
    expect.hasAssertions();

    runGroups();
  });

  test("rejects out-of-range sidebar reorders", () => {
    expect.hasAssertions();

    runReorderBounds();
  });

  test("formats pin titles and pressed states", () => {
    expect.hasAssertions();

    runMarkup();
  });
});
