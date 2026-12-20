import { beforeEach, describe, expect, test } from "vitest";
import {
  LAST_VISITED_ROUTE_STORAGE_KEY,
  normalizeLastVisitedRoute,
  readStoredLastVisitedRoute,
  routeFromLocation,
  writeStoredLastVisitedRoute,
} from "./lastVisitedRoute";

const OVERSIZED_ROUTE_LENGTH = 3000;

beforeEach(() => {
  window.localStorage.clear();
});

describe("normalizeLastVisitedRoute", () => {
  test("collapses to the first-level screen and drops query and hash", () => {
    expect.hasAssertions();
    expect(normalizeLastVisitedRoute("/catalog/collections")).toBe(
      "/catalog/collections",
    );
    expect(normalizeLastVisitedRoute("/catalog/import-export")).toBe(
      "/catalog/import-export",
    );
    expect(normalizeLastVisitedRoute("/catalog/all-notes")).toBe(
      "/catalog/all-notes",
    );
    expect(normalizeLastVisitedRoute("/catalog/banknotes")).toBe(
      "/catalog/collections",
    );
    // A collection restores on its table, never the slideshow or editor hash.
    expect(normalizeLastVisitedRoute("/catalog/collections/1/view")).toBe(
      "/catalog/collections/1/view",
    );
    expect(normalizeLastVisitedRoute("/catalog/collections/1/edit")).toBe(
      "/catalog/collections/1/view",
    );
    expect(normalizeLastVisitedRoute("/catalog/collections/1")).toBe(
      "/catalog/collections/1/view",
    );
    expect(
      normalizeLastVisitedRoute("/catalog/collections/1/view#slideshow/2"),
    ).toBe("/catalog/collections/1/view");
    expect(
      normalizeLastVisitedRoute("/catalog/collections/1/view#edit/7"),
    ).toBe("/catalog/collections/1/view");
    // A showcase restores on its root view, never a `?node=` drill or edit.
    expect(normalizeLastVisitedRoute("/portfolio/showcases/2/view")).toBe(
      "/portfolio/showcases/2/view",
    );
    expect(normalizeLastVisitedRoute("/portfolio/showcases/2/edit")).toBe(
      "/portfolio/showcases/2/view",
    );
    expect(normalizeLastVisitedRoute("/portfolio/showcases/2")).toBe(
      "/portfolio/showcases/2/view",
    );
    expect(
      normalizeLastVisitedRoute("/portfolio/showcases/2/view?node=3"),
    ).toBe("/portfolio/showcases/2/view");
  });

  test("rejects the root, unknown, note-editor, and draft addresses", () => {
    expect.hasAssertions();
    expect(normalizeLastVisitedRoute(undefined)).toBeUndefined();
    expect(normalizeLastVisitedRoute("")).toBeUndefined();
    expect(normalizeLastVisitedRoute("/")).toBeUndefined();
    expect(normalizeLastVisitedRoute("/settings/advanced")).toBeUndefined();
    expect(normalizeLastVisitedRoute("/api/health")).toBeUndefined();
    // The standalone note editor names no collection to restore.
    expect(normalizeLastVisitedRoute("/catalog/notes/7/edit")).toBeUndefined();
    expect(
      normalizeLastVisitedRoute("/catalog/collections/abc/view"),
    ).toBeUndefined();
    expect(
      normalizeLastVisitedRoute("/catalog/collections/1/view/extra"),
    ).toBeUndefined();
    expect(normalizeLastVisitedRoute("/portfolio/showcases")).toBeUndefined();
    expect(
      normalizeLastVisitedRoute("/portfolio/showcases/2/view/extra"),
    ).toBeUndefined();
    expect(
      normalizeLastVisitedRoute("/catalog/collections/new/edit"),
    ).toBeUndefined();
    expect(
      normalizeLastVisitedRoute("/portfolio/showcases/new/edit"),
    ).toBeUndefined();
  });

  test("rejects absolute urls and suspicious values", () => {
    expect.hasAssertions();
    expect(normalizeLastVisitedRoute("https://example.com/")).toBeUndefined();
    expect(normalizeLastVisitedRoute("//catalog/x")).toBeUndefined();
    expect(normalizeLastVisitedRoute("/catalog/x with space")).toBeUndefined();
    expect(normalizeLastVisitedRoute(String.raw`/catalog/\x`)).toBeUndefined();
    expect(normalizeLastVisitedRoute(`"/catalog/x"`)).toBeUndefined();
    expect(
      normalizeLastVisitedRoute("a".repeat(OVERSIZED_ROUTE_LENGTH)),
    ).toBeUndefined();
  });
});

describe("stored last visited route", () => {
  test("round-trips through localStorage", () => {
    expect.hasAssertions();
    expect(readStoredLastVisitedRoute()).toBeUndefined();

    writeStoredLastVisitedRoute("/catalog/collections/1/view");

    expect(readStoredLastVisitedRoute()).toBe("/catalog/collections/1/view");
    expect(window.localStorage.getItem(LAST_VISITED_ROUTE_STORAGE_KEY)).toBe(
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
