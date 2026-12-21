import { beforeEach, describe, expect, test } from "vitest";
import lastVisitedRouteModule from "./last-visited-route";

let {
  LAST_VISITED_ROUTE_STORAGE_KEY,
  normalizeLastVisitedRoute,
  readStoredLastVisitedRoute,
  routeFromLocation,
  writeStoredLastVisitedRoute,
} = lastVisitedRouteModule;

const OVERSIZED_ROUTE_LENGTH = 3000,
  expectNormalizedRoutes = function expectNormalizedRoutes(
    cases: [string | undefined, string | undefined][],
  ): void {
    for (const [input, expected] of cases) {
      expect(normalizeLastVisitedRoute(input)).toBe(expected);
    }
  },
  registerTestHooks = function registerTestHooks(): void {
    beforeEach(() => {
      localStorage.clear();
    });
  };

describe("normalizeLastVisitedRoute", () => {
  registerTestHooks();

  test("collapses to the first-level screen and drops query and hash", () => {
    expect.hasAssertions();

    expectNormalizedRoutes([
      ["/catalog/collections", "/catalog/collections"],
      ["/catalog/import-export", "/catalog/import-export"],
      ["/catalog/all-notes", "/catalog/all-notes"],
      ["/catalog/banknotes", "/catalog/collections"],
      // A collection restores on its table, never the slideshow or editor hash.
      ["/catalog/collections/1/view", "/catalog/collections/1/view"],
      ["/catalog/collections/1/edit", "/catalog/collections/1/view"],
      ["/catalog/collections/1", "/catalog/collections/1/view"],
      [
        "/catalog/collections/1/view#slideshow/2",
        "/catalog/collections/1/view",
      ],
      ["/catalog/collections/1/view#edit/7", "/catalog/collections/1/view"],
      // A showcase restores on its root view, never a `?node=` drill or edit.
      ["/portfolio/showcases/2/view", "/portfolio/showcases/2/view"],
      ["/portfolio/showcases/2/edit", "/portfolio/showcases/2/view"],
      ["/portfolio/showcases/2", "/portfolio/showcases/2/view"],
      ["/portfolio/showcases/2/view?node=3", "/portfolio/showcases/2/view"],
    ]);
  });

  test("rejects the root, unknown, note-editor, and draft addresses", () => {
    expect.hasAssertions();

    expectNormalizedRoutes([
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
    ]);
  });

  test("rejects absolute urls and suspicious values", () => {
    expect.hasAssertions();
    expect(normalizeLastVisitedRoute("https://example.com/")).toBeUndefined();
    expect(normalizeLastVisitedRoute("//catalog/x")).toBeUndefined();
    expect(normalizeLastVisitedRoute("/catalog/x with space")).toBeUndefined();
    expect(normalizeLastVisitedRoute(String.raw`/catalog/\x`)).toBeUndefined();
    expect(normalizeLastVisitedRoute(`"/catalog/x"`)).toBeUndefined();
  });

  test("rejects oversized routes", () => {
    expect.hasAssertions();
    expect(
      normalizeLastVisitedRoute("a".repeat(OVERSIZED_ROUTE_LENGTH)),
    ).toBeUndefined();
  });
});

describe("stored last visited route", () => {
  registerTestHooks();

  test("round-trips through localStorage", () => {
    expect.hasAssertions();
    expect(readStoredLastVisitedRoute()).toBeUndefined();

    writeStoredLastVisitedRoute("/catalog/collections/1/view");

    expect(readStoredLastVisitedRoute()).toBe("/catalog/collections/1/view");
    expect(localStorage.getItem(LAST_VISITED_ROUTE_STORAGE_KEY)).toBe(
      "/catalog/collections/1/view",
    );
  });

  test("an invalid write clears the stored route", () => {
    expect.hasAssertions();

    writeStoredLastVisitedRoute("/catalog/collections/1/view");
    writeStoredLastVisitedRoute("/");

    expect(readStoredLastVisitedRoute()).toBeUndefined();
  });

  test("routeFromLocation collapses to the first level", () => {
    expect.hasAssertions();
    expect(
      routeFromLocation({
        hash: "",
        pathname: "/portfolio/showcases/2/view",
        search: "?node=3",
      }),
    ).toBe("/portfolio/showcases/2/view");
    expect(
      routeFromLocation({
        hash: "#slideshow/2",
        pathname: "/catalog/collections/1/view",
        search: "",
      }),
    ).toBe("/catalog/collections/1/view");
    expect(
      routeFromLocation({
        hash: "",
        pathname: "/catalog/collections/1/edit",
        search: "",
      }),
    ).toBe("/catalog/collections/1/view");
    expect(
      routeFromLocation({ hash: "", pathname: "/", search: "" }),
    ).toBeUndefined();
    expect(routeFromLocation(undefined)).toBeUndefined();
  });
});
