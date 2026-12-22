import { describe, expect, test } from "vitest";
import sidebarModelModule, {
  type CursorStop,
  type SidebarItem,
} from "../../src/lib/sidebar-model";
import fixturesModule from "../support/fixtures";

const {
    activeStopIndex,
    cursorStopsFor,
    dropPlacementFor,
    initialsOf,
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
  ];

describe("initialsOf", () => {
  test("reads one word as its first two letters and two as the initials", () => {
    expect.hasAssertions();
    expect(initialsOf("Default")).toBe("DE");
    expect(initialsOf("World Notes")).toBe("WN");
    expect(initialsOf("Bank of England")).toBe("BE");
  });

  test("gives a blank name a mark instead of nothing", () => {
    expect.hasAssertions();
    expect(initialsOf("")).toBe("?");
    expect(initialsOf()).toBe("?");
    // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
    expect(initialsOf(" ".repeat(3))).toBe("?");
  });
});

describe("railIdentity", () => {
  test("prefers a count, then a showcase's fraction, then initials", () => {
    expect.hasAssertions();
    expect(
      railIdentity({ count: 4, icon: "banknote", key: "a", label: "Default" }),
    ).toBe("4");
    expect(
      railIdentity({
        count: "2 / 7",
        icon: "showcases",
        key: "b",
        label: "Show One",
        showcaseId: 10,
      }),
    ).toBe("2/7");
    expect(
      railIdentity({
        count: undefined,
        icon: "banknote",
        key: "c",
        label: "Default",
      }),
    ).toBe("DE");
  });
});

describe("isItemActive", () => {
  const item: SidebarItem = {
    icon: "banknote",
    key: "collection-1",
    label: "Default",
    to: "/catalog/collections/1/view",
  };

  test("matches the route and its children, not a sibling route", () => {
    expect.hasAssertions();
    expect(isItemActive(item, "/catalog/collections/1/view")).toBe(true);
    expect(isItemActive(item, "/catalog/collections/1/view/extra")).toBe(true);
    expect(isItemActive(item, "/catalog/collections/10/view")).toBe(false);
  });

  test("uses a custom matcher when the item has one", () => {
    expect.hasAssertions();
    expect(
      isItemActive(
        {
          ...item,
          matches: (pathname) => pathname === "/elsewhere",
        },
        "/elsewhere",
      ),
    ).toBe(true);
  });

  test("never matches an item without a route", () => {
    expect.hasAssertions();
    expect(
      isItemActive({ icon: "plus", key: "new", label: "New" }, "/anything"),
    ).toBe(false);
  });
});

describe("isReorderableItem", () => {
  test("accepts saved collection and showcase rows only", () => {
    expect.hasAssertions();
    expect(
      isReorderableItem({
        collectionId: 1,
        icon: "banknote",
        key: "a",
        label: "A",
      }),
    ).toBe(true);
    expect(
      isReorderableItem({
        icon: "showcases",
        key: "b",
        label: "B",
        showcaseId: 2,
      }),
    ).toBe(true);
    expect(
      isReorderableItem({
        collectionId: "new",
        icon: "banknote",
        key: "c",
        label: "C",
        pending: true,
      }),
    ).toBe(false);
    expect(isReorderableItem({ icon: "swap", key: "d", label: "D" })).toBe(
      false,
    );
  });
});

describe("rowTarget and sameRow", () => {
  test("names a row by scope and provider id", () => {
    expect.hasAssertions();
    expect(
      rowTarget({ icon: "showcases", key: "a", label: "A", showcaseId: 10 }),
    ).toStrictEqual({ id: 10, scope: "showcase" });
    expect(
      rowTarget({ collectionId: 2, icon: "banknote", key: "b", label: "B" }),
    ).toStrictEqual({ id: 2, scope: "collection" });
  });

  test("matches both the scope and the id", () => {
    expect.hasAssertions();

    const target = { id: 2, scope: "collection" as const };

    expect(sameRow(target, "collection", 2)).toBe(true);
    expect(sameRow(target, "showcase", 2)).toBe(false);
    expect(sameRow(target, "collection", MISMATCHED_COLLECTION_ID)).toBe(false);
    expect(sameRow(undefined, "collection", 2)).toBe(false);
  });
});

describe("sidebarGroups", () => {
  test("puts All notes, collections, the create action and Import / Export in Catalog", () => {
    expect.hasAssertions();

    const [catalog] = sidebarGroups({
      collections,
      pendingCollection: undefined,
      showcases,
    });

    expect(catalog.items.map((item) => item.label)).toStrictEqual([
      "All notes",
      "Default",
      "Archive",
      "New collection",
      "Import / Export",
    ]);
  });

  test("adds a pending collection as a draft row and lists showcases after", () => {
    expect.hasAssertions();

    const groups = sidebarGroups({
      collections,
      pendingCollection: { name: "  " },
      showcases,
    });

    expect(groups[0].items.map((item) => item.label)).toContain("Collection");
    expect(
      groups[0].items.find((item) => item.key === "collection-new")?.ariaLabel,
    ).toBe("Unsaved collection: Collection");
    expect(groups[1].items.map((item) => item.label)).toStrictEqual([
      "Show One",
      "Show Two",
      "New showcase",
    ]);
  });
});

describe("cursorStopsFor", () => {
  test("starts at the pin and then walks every row in order", () => {
    expect.hasAssertions();

    const stops = cursorStopsFor(
      sidebarGroups({ collections, pendingCollection: undefined, showcases }),
    );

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

  test("opens on the current route and falls back to the first stop", () => {
    expect.hasAssertions();

    const stops = cursorStopsFor(
      sidebarGroups({ collections, pendingCollection: undefined, showcases }),
    );

    expect(activeStopIndex(stops, "/catalog/collections/2/view")).toBe(
      ARCHIVE_COLLECTION_STOP_INDEX,
    );
    expect(activeStopIndex(stops, "/nowhere")).toBe(0);
  });

  test("finds a row's stop by id and scope", () => {
    expect.hasAssertions();

    const stops = cursorStopsFor(
      sidebarGroups({ collections, pendingCollection: undefined, showcases }),
    );

    expect(stopIndexForRow(stops, "collection", 2)).toBe(
      ARCHIVE_COLLECTION_STOP_INDEX,
    );
    expect(stopIndexForRow(stops, "showcase", SHOWCASE_TWO_ID)).toBe(
      SHOWCASE_TWO_STOP_INDEX,
    );
    expect(stopIndexForRow(stops, "showcase", 2)).toBe(-1);
  });
});

describe("dropPlacementFor", () => {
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
});
