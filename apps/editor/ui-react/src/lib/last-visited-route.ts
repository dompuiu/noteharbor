import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type DesktopTypes from "../types/desktop";

// The last visited page, remembered like the Tauri window position so the
// Next launch opens where the previous session left off. Web builds keep it
// In `localStorage`; the desktop shell additionally persists it file-backed
// Through `globalThis.noteHarborDesktop` (every desktop launch is a fresh
// `localStorage` origin behind the embedded server's random port, mirroring
// The showcase photo size in `photo-size.ts`).
const LAST_VISITED_ROUTE_STORAGE_KEY = "noteharbor.lastVisitedRoute",
  MAX_LAST_VISITED_ROUTE_LENGTH = 2000,
  LAST_VISITED_EXACT_ROUTES: Record<string, string> = {
    "/catalog/all-notes": "/catalog/all-notes",
    "/catalog/banknotes": "/catalog/collections",
    "/catalog/collections": "/catalog/collections",
    "/catalog/import-export": "/catalog/import-export",
  },
  COLLECTION_LAST_VISITED_ROUTE =
    /^\/catalog\/collections\/(?<id>[^/]+)(?:\/(?:view|edit))?\/?$/,
  SHOWCASE_LAST_VISITED_ROUTE =
    /^\/portfolio\/showcases\/(?<id>[^/]+)(?:\/(?:view|edit))?\/?$/,
  // Keep in sync with `normalize_last_visited_route` in
  // `desktop-tauri/src-tauri/src/prefs.rs`.
  //
  // Only the first level restores: a collection lands on its table
  // (`/catalog/collections/:id/view`), a showcase on its root view - never a
  // Slideshow / preview hash, a `?node=` drill, an edit canvas, or the
  // Standalone note editor. Query and hash are always dropped, and anything
  // Without a first-level screen normalizes to `undefined` so the app boots on the
  // Default destination instead.
  numericViewRoute = function numericViewRoute(
    id: string,
    basePath: string,
  ): string | undefined {
    if (!/^[1-9][0-9]*$/.test(id)) {
      return undefined;
    }
    return `${basePath}/${id}/view`;
  },
  collapseLastVisitedPathname = function collapseLastVisitedPathname(
    pathname: string,
  ): string | undefined {
    const exactRoute = LAST_VISITED_EXACT_ROUTES[pathname],
      collectionMatch = COLLECTION_LAST_VISITED_ROUTE.exec(pathname),
      showcaseMatch = SHOWCASE_LAST_VISITED_ROUTE.exec(pathname);
    if (exactRoute) {
      return exactRoute;
    }
    if (collectionMatch) {
      return numericViewRoute(collectionMatch[1], "/catalog/collections");
    }
    if (!showcaseMatch) {
      return undefined;
    }
    return numericViewRoute(showcaseMatch[1], "/portfolio/showcases");
  },
  isValidStoredLastVisitedRoute = function isValidStoredLastVisitedRoute(
    raw: string,
  ): boolean {
    if (!raw || raw.length > MAX_LAST_VISITED_ROUTE_LENGTH) {
      return false;
    }
    if (!raw.startsWith("/") || raw.startsWith("//")) {
      return false;
    }
    // eslint-disable-next-line no-control-regex
    return !/[\u{0}-\u{1F}\u{7F} \\"<>`]/u.test(raw);
  },
  stripQueryAndHash = function stripQueryAndHash(raw: string): string {
    const pathEnd = raw.search(/[?#]/);
    if (pathEnd === -1) {
      return raw;
    }
    return raw.slice(0, pathEnd);
  },
  normalizeLastVisitedRoute = function normalizeLastVisitedRoute(
    value: unknown,
  ): string | undefined {
    if (typeof value !== "string") {
      return undefined;
    }
    const raw = value.trim(),
      pathname = stripQueryAndHash(raw);
    if (!isValidStoredLastVisitedRoute(raw)) {
      return undefined;
    }
    if (pathname.split("/").includes("new")) {
      return undefined;
    }
    return collapseLastVisitedPathname(pathname);
  },
  readStoredLastVisitedRoute = function readStoredLastVisitedRoute():
    | string
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    return normalizeLastVisitedRoute(
      localStorage.getItem(LAST_VISITED_ROUTE_STORAGE_KEY),
    );
  },
  writeStoredLastVisitedRoute = function writeStoredLastVisitedRoute(
    route: unknown,
  ): void {
    if (typeof window === "undefined") {
      return;
    }
    const normalized = normalizeLastVisitedRoute(route);
    if (normalized == undefined) {
      localStorage.removeItem(LAST_VISITED_ROUTE_STORAGE_KEY);
      return;
    }
    localStorage.setItem(LAST_VISITED_ROUTE_STORAGE_KEY, normalized);
  },
  hasLastVisitedRouteBridgeMethods = function hasLastVisitedRouteBridgeMethods(
    bridge: DesktopTypes.NoteHarborDesktop,
  ): bridge is LastVisitedRouteBridge {
    return (
      typeof bridge.getLastVisitedRoute === "function" &&
      typeof bridge.setLastVisitedRoute === "function"
    );
  },
  getDesktopLastVisitedRouteBridge =
    function getDesktopLastVisitedRouteBridge():
      | LastVisitedRouteBridge
      | undefined {
      if (typeof window === "undefined") {
        return undefined;
      }
      const bridge = globalThis.noteHarborDesktop;
      if (!bridge || !hasLastVisitedRouteBridgeMethods(bridge)) {
        return undefined;
      }
      return bridge;
    },
  routeFromLocation = function routeFromLocation(
    location: VisitedLocation | undefined,
  ): string | undefined {
    if (!location) {
      return undefined;
    }
    const pathname = location.pathname ?? "",
      search = location.search ?? "",
      hash = location.hash ?? "";
    return normalizeLastVisitedRoute(`${pathname}${search}${hash}`);
  },
  restoreLastVisitedRoute = function restoreLastVisitedRoute(
    pathname: string,
    navigate: ReturnType<typeof useNavigate>,
  ): void {
    if (pathname !== "/") {
      return;
    }
    const bridge = getDesktopLastVisitedRouteBridge();
    if (bridge) {
      bridge
        .getLastVisitedRoute()
        .then((stored) => {
          const route = normalizeLastVisitedRoute(stored);
          if (route) {
            void navigate(route, { replace: true });
          }
        })
        .catch(() => {});
      return;
    }
    {
      const stored = readStoredLastVisitedRoute();
      if (stored) {
        void navigate(stored, { replace: true });
      }
    }
  },
  // Persists every visited page and, when the app boots on `/`, restores the
  // Remembered one. On desktop the Tauri shell already loads the saved route
  // As the WebView's initial URL (see `initial_app_url`), so the restore is a
  // No-op there; it covers web builds and a missing initial URL.
  LastVisitedRouteSync = function LastVisitedRouteSync() {
    const location = useLocation(),
      navigate = useNavigate(),
      restoredRef = useRef(false),
      lastWrittenRouteRef = useRef<string | undefined>(undefined),
      route = routeFromLocation(location);

    useEffect(() => {
      if (route == undefined) {
        return;
      }

      // A slideshow hash changes on every note, but the persisted route only
      // Keeps the first-level pathname. Skip the `localStorage` write and the
      // Desktop IPC round-trip when the stored value would not change.
      if (lastWrittenRouteRef.current === route) {
        return;
      }

      lastWrittenRouteRef.current = route;
      writeStoredLastVisitedRoute(route);
      getDesktopLastVisitedRouteBridge()
        ?.setLastVisitedRoute(route)
        .catch(() => {});
    }, [route]);

    useEffect(() => {
      if (restoredRef.current) {
        return;
      }
      restoredRef.current = true;
      restoreLastVisitedRoute(location.pathname, navigate);
    }, [location.pathname, navigate]);

    return undefined;
  },
  lastVisitedRouteModule = {
    LAST_VISITED_ROUTE_STORAGE_KEY,
    LastVisitedRouteSync,
    normalizeLastVisitedRoute,
    readStoredLastVisitedRoute,
    routeFromLocation,
    writeStoredLastVisitedRoute,
  };

interface VisitedLocation {
  pathname?: string;
  search?: string;
  hash?: string;
}

type LastVisitedRouteBridge = DesktopTypes.NoteHarborDesktop & {
  getLastVisitedRoute: NonNullable<
    DesktopTypes.NoteHarborDesktop["getLastVisitedRoute"]
  >;
  setLastVisitedRoute: NonNullable<
    DesktopTypes.NoteHarborDesktop["setLastVisitedRoute"]
  >;
};

export default lastVisitedRouteModule;
