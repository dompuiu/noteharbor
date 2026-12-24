import { describe, expect, test } from "vitest";
import lastVisitedRouteModule from "../../src/lib/last-visited-route";
import runWithSetupModule from "../support/run-with-setup";

type RouteLocation = Parameters<typeof routeFromLocation>[0];

const {
    LAST_VISITED_ROUTE_STORAGE_KEY,
    normalizeLastVisitedRoute,
    readStoredLastVisitedRoute,
    routeFromLocation,
    writeStoredLastVisitedRoute,
  } = lastVisitedRouteModule,
  OVERSIZED_ROUTE_LENGTH = 3000,
  expectNormalizedRoutes = function expectNormalizedRoutes(
    cases: readonly (readonly [string | undefined, string | undefined])[],
  ): void {
    for (const [input, expected] of cases) {
      expect(normalizeLastVisitedRoute(input)).toBe(expected);
    }
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
  },
  collapseCases: readonly (readonly [
    string | undefined,
    string | undefined,
  ])[] = [
    ["/catalog/collections", "/catalog/collections"],
    ["/catalog/import-export", "/catalog/import-export"],
    ["/catalog/all-notes", "/catalog/all-notes"],
    ["/catalog/banknotes", "/catalog/collections"],
    // A collection restores on its table, never the slideshow or editor hash.
    ["/catalog/collections/1/view", "/catalog/collections/1/view"],
    ["/catalog/collections/1/edit", "/catalog/collections/1/view"],
    ["/catalog/collections/1", "/catalog/collections/1/view"],
    ["/catalog/collections/1/view#slideshow/2", "/catalog/collections/1/view"],
    ["/catalog/collections/1/view#edit/7", "/catalog/collections/1/view"],
    // A showcase restores on its root view, never a `?node=` drill or edit.
    ["/portfolio/showcases/2/view", "/portfolio/showcases/2/view"],
    ["/portfolio/showcases/2/edit", "/portfolio/showcases/2/view"],
    ["/portfolio/showcases/2", "/portfolio/showcases/2/view"],
    ["/portfolio/showcases/2/view?node=3", "/portfolio/showcases/2/view"],
  ],
  rejectCases: readonly (readonly [string | undefined, string | undefined])[] =
    [
      [undefined, undefined],
      ["", undefined],
      ["/", undefined],
      ["/settings/advanced", undefined],
      ["/api/health", undefined],
      // The standalone note editor names no collection to restore.
      ["/catalog/notes/7/edit", undefined],
      ["/catalog/collections/abc/view", undefined],
      ["/catalog/collections/1/view/extra", undefined],
      ["/portfolio/showcases", undefined],
      ["/portfolio/showcases/2/view/extra", undefined],
      ["/catalog/collections/new/edit", undefined],
      ["/portfolio/showcases/new/edit", undefined],
    ],
  locationCases: readonly (readonly [RouteLocation, string])[] = [
    [
      { hash: "", pathname: "/portfolio/showcases/2/view", search: "?node=3" },
      "/portfolio/showcases/2/view",
    ],
    [
      {
        hash: "#slideshow/2",
        pathname: "/catalog/collections/1/view",
        search: "",
      },
      "/catalog/collections/1/view",
    ],
    [
      { hash: "", pathname: "/catalog/collections/1/edit", search: "" },
      "/catalog/collections/1/view",
    ],
  ],
  expectCollapseCases = function expectCollapseCases(): void {
    expectNormalizedRoutes(collapseCases);
  },
  expectRejectCases = function expectRejectCases(): void {
    expectNormalizedRoutes(rejectCases);
  },
  expectLocationRoutes = function expectLocationRoutes(): void {
    for (const [location, expected] of locationCases) {
      expect(routeFromLocation(location)).toBe(expected);
    }

    expect(routeFromLocation()).toBeUndefined();
  };

describe("normalizeLastVisitedRoute", () => {
  test("collapses to the first-level screen and drops query and hash", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, expectCollapseCases);
  });
});

describe("normalizeLastVisitedRoute part 2", () => {
  test("rejects the root, unknown, note-editor, and draft addresses", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, expectRejectCases);
  });
});

describe("normalizeLastVisitedRoute part 3", () => {
  test("rejects absolute urls and suspicious values", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      expect(normalizeLastVisitedRoute("https://example.com/")).toBeUndefined();
      expect(normalizeLastVisitedRoute("//catalog/x")).toBeUndefined();
      expect(
        normalizeLastVisitedRoute("/catalog/x with space"),
      ).toBeUndefined();
      expect(
        normalizeLastVisitedRoute(String.raw`/catalog/\x`),
      ).toBeUndefined();
      expect(normalizeLastVisitedRoute(`"/catalog/x"`)).toBeUndefined();
    });
  });
});

describe("normalizeLastVisitedRoute part 4", () => {
  test("rejects oversized routes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      expect(
        normalizeLastVisitedRoute("a".repeat(OVERSIZED_ROUTE_LENGTH)),
      ).toBeUndefined();
    });
  });
});

describe("stored last visited route", () => {
  test("round-trips through localStorage", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      expect(readStoredLastVisitedRoute()).toBeUndefined();

      writeStoredLastVisitedRoute("/catalog/collections/1/view");

      expect(readStoredLastVisitedRoute()).toBe("/catalog/collections/1/view");
      expect(localStorage.getItem(LAST_VISITED_ROUTE_STORAGE_KEY)).toBe(
        "/catalog/collections/1/view",
      );
    });
  });
});

describe("stored last visited route part 2", () => {
  test("an invalid write clears the stored route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      writeStoredLastVisitedRoute("/catalog/collections/1/view");
      writeStoredLastVisitedRoute("/");

      expect(readStoredLastVisitedRoute()).toBeUndefined();
    });
  });
});

describe("stored last visited route part 3", () => {
  test("routeFromLocation collapses to the first level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, expectLocationRoutes);
  });
});
