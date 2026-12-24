import { describe, expect, test } from "vitest";
import sidebarModelModule from "../../src/lib/sidebar-model";
import sidebarModelSupport from "./sidebar-model.support";

const { initialsOf } = sidebarModelModule,
  {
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
  } = sidebarModelSupport;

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
  registerRailIdentityTest();
});

describe("isItemActive", () => {
  registerItemActiveTests();
  registerCustomItemMatcherTest();
  registerRoutelessItemTest();
});

describe("isReorderableItem", () => {
  registerReorderableItemTest();
});

describe("rowTarget and sameRow", () => {
  registerRowTargetTest();
  registerSameRowTest();
});

describe("sidebarGroups", () => {
  registerCatalogGroupsTest();
  registerPendingCollectionGroupsTest();
});

describe("cursorStopsFor", () => {
  registerCursorStopOrderTest();
  registerActiveStopTest();
  registerStopIndexTest();
});

describe("dropPlacementFor", () => {
  registerDropPlacementTest();
});
