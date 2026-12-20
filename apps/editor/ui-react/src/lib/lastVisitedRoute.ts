import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { NoteHarborDesktop } from "../types/desktop";

// The last visited page, remembered like the Tauri window position so the
// Next launch opens where the previous session left off. Web builds keep it
// In `localStorage`; the desktop shell additionally persists it file-backed
// Through `window.noteHarborDesktop` (every desktop launch is a fresh
// `localStorage` origin behind the embedded server's random port, mirroring
// The showcase photo size in `photoSize.js`).
const LAST_VISITED_ROUTE_STORAGE_KEY = "noteharbor.lastVisitedRoute",
  MAX_LAST_VISITED_ROUTE_LENGTH = 2000,
  // Keep in sync with `normalize_last_visited_route` in
  // `desktop-tauri/src-tauri/src/prefs.rs`.
  //
  // Only the first level restores: a collection lands on its table
  // (`/catalog/collections/:id/view`), a showcase on its root view - never a
  // Slideshow / preview hash, a `?node=` drill, an edit canvas, or the
  // Standalone note editor. Query and hash are always dropped, and anything
  // Without a first-level screen normalizes to `undefined` so the app boots on the
  // Default destination instead.
  collapseLastVisitedPathname = function collapseLastVisitedPathname(
    pathname: string,
  ): string | undefined {
    if (pathname === "/catalog/collections") {
      return "/catalog/collections";
    }
    if (pathname === "/catalog/import-export") {
      return "/catalog/import-export";
    }
    if (pathname === "/catalog/all-notes") {
      return "/catalog/all-notes";
    }
    if (pathname === "/catalog/banknotes") {
      return "/catalog/collections";
    }
    const collectionMatch =
      /^\/catalog\/collections\/([^/]+)(?:\/(view|edit))?\/?$/.exec(pathname);
    if (collectionMatch) {
      const id = collectionMatch[1];
      if (/^[1-9][0-9]*$/.test(id)) {
        return `/catalog/collections/${id}/view`;
      }
      return undefined;
    }
    {
      const showcaseMatch =
        /^\/portfolio\/showcases\/([^/]+)(?:\/(view|edit))?\/?$/.exec(pathname);
      if (showcaseMatch) {
        const id = showcaseMatch[1];
        if (/^[1-9][0-9]*$/.test(id)) {
          return `/portfolio/showcases/${id}/view`;
        }
        return undefined;
      }
    }
    return undefined;
  },
  normalizeLastVisitedRoute = function normalizeLastVisitedRoute(
    value: unknown,
  ): string | undefined {
    if (typeof value !== "string") {
      return undefined;
    }
    const raw = value.trim();
    if (!raw || raw.length > MAX_LAST_VISITED_ROUTE_LENGTH) {
      return undefined;
    }
    if (!raw.startsWith("/") || raw.startsWith("//")) {
      return undefined;
    }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001F\u007F \\"<>`]/.test(raw)) {
      return undefined;
    }
    {
      const pathEnd = raw.search(/[?#]/);
      let pathname;
      if (pathEnd === -1) {
        pathname = raw;
      } else {
        pathname = raw.slice(0, pathEnd);
      }

      if (pathname.split("/").includes("new")) {
        return undefined;
      }
      return collapseLastVisitedPathname(pathname);
    }
  },
  readStoredLastVisitedRoute = function readStoredLastVisitedRoute():
    | string
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    return normalizeLastVisitedRoute(
      window.localStorage.getItem(LAST_VISITED_ROUTE_STORAGE_KEY),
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
      window.localStorage.removeItem(LAST_VISITED_ROUTE_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(LAST_VISITED_ROUTE_STORAGE_KEY, normalized);
  },
  hasLastVisitedRouteBridgeMethods = function hasLastVisitedRouteBridgeMethods(
    bridge: NoteHarborDesktop,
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
      const bridge = window.noteHarborDesktop;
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
      if (location.pathname !== "/") {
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
    }, [location.pathname, navigate]);

    return undefined;
  };

interface VisitedLocation {
  pathname?: string;
  search?: string;
  hash?: string;
}

type LastVisitedRouteBridge = NoteHarborDesktop & {
  getLastVisitedRoute: NonNullable<NoteHarborDesktop["getLastVisitedRoute"]>;
  setLastVisitedRoute: NonNullable<NoteHarborDesktop["setLastVisitedRoute"]>;
};

export {
  LAST_VISITED_ROUTE_STORAGE_KEY,
  LastVisitedRouteSync,
  normalizeLastVisitedRoute,
  readStoredLastVisitedRoute,
  routeFromLocation,
  writeStoredLastVisitedRoute,
};
