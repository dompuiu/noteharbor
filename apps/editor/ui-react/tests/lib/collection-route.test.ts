import { describe, expect, test } from "vitest";
import collectionRouteNotFound from "../../src/lib/collection-route";
import fixturesModule from "../support/fixtures";

const { makeCollection } = fixturesModule,
  base = {
    collection: undefined,
    collectionId: 1,
    collectionsError: "",
    isNew: false,
    loadingCollections: false,
  };

describe("collectionRouteNotFound", () => {
  test("never reports the draft route", () => {
    expect.hasAssertions();
    expect(collectionRouteNotFound({ ...base, isNew: true })).toBe(false);
  });

  test("reports an id that is not a positive integer", () => {
    expect.hasAssertions();
    expect(collectionRouteNotFound({ ...base, collectionId: 0 })).toBe(true);
    expect(collectionRouteNotFound({ ...base, collectionId: 1.5 })).toBe(true);
    expect(collectionRouteNotFound({ ...base, collectionId: Number.NaN })).toBe(
      true,
    );
  });
});

describe("collectionRouteNotFound loading", () => {
  test("waits while the list is loading and stays quiet on a list error", () => {
    expect.hasAssertions();
    expect(collectionRouteNotFound({ ...base, loadingCollections: true })).toBe(
      false,
    );
    expect(
      collectionRouteNotFound({ ...base, collectionsError: "offline" }),
    ).toBe(false);
  });
});

describe("collectionRouteNotFound missing", () => {
  test("reports a missing row once the list is there", () => {
    expect.hasAssertions();
    expect(collectionRouteNotFound(base)).toBe(true);
    expect(
      collectionRouteNotFound({
        ...base,
        collection: makeCollection({ id: 1 }),
      }),
    ).toBe(false);
  });
});
