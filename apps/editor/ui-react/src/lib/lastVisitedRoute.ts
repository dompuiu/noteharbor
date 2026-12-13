import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { NoteHarborDesktop } from "../types/desktop";

// The last visited page, remembered like the Tauri window position so the
// next launch opens where the previous session left off. Web builds keep it
// in localStorage; the desktop shell additionally persists it file-backed
// through `window.noteHarborDesktop` (every desktop launch is a fresh
// localStorage origin behind the embedded server's random port, mirroring
// the showcase photo size in `photoSize.js`).
const LAST_VISITED_ROUTE_STORAGE_KEY = "noteharbor.lastVisitedRoute";

const MAX_LAST_VISITED_ROUTE_LENGTH = 2000;

interface VisitedLocation {
  pathname?: string | null;
  search?: string | null;
  hash?: string | null;
}

type LastVisitedRouteBridge = NoteHarborDesktop & {
  getLastVisitedRoute: NonNullable<NoteHarborDesktop["getLastVisitedRoute"]>;
  setLastVisitedRoute: NonNullable<NoteHarborDesktop["setLastVisitedRoute"]>;
};

// Keep in sync with `normalize_last_visited_route` in
// `desktop-tauri/src-tauri/src/prefs.rs`.
//
// Only the first level restores: a collection lands on its table
// (`/catalog/collections/:id/view`), a showcase on its root view - never a
// slideshow / preview hash, a `?node=` drill, an edit canvas, or the
// standalone note editor. Query and hash are always dropped, and anything
// without a first-level screen normalizes to `null` so the app boots on the
// default destination instead.
function collapseLastVisitedPathname(pathname: string): string | null {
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
  const collectionMatch = pathname.match(
    /^\/catalog\/collections\/([^/]+)(?:\/(view|edit))?\/?$/,
  );
  if (collectionMatch) {
    const id = collectionMatch[1];
    if (/^[1-9][0-9]*$/.test(id)) {
      return `/catalog/collections/${id}/view`;
    }
    return null;
  }
  const showcaseMatch = pathname.match(
    /^\/portfolio\/showcases\/([^/]+)(?:\/(view|edit))?\/?$/,
  );
  if (showcaseMatch) {
    const id = showcaseMatch[1];
    if (/^[1-9][0-9]*$/.test(id)) {
      return `/portfolio/showcases/${id}/view`;
    }
    return null;
  }
  return null;
}

function normalizeLastVisitedRoute(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const raw = value.trim();
  if (!raw || raw.length > MAX_LAST_VISITED_ROUTE_LENGTH) {
    return null;
  }
  if (!raw.startsWith("/") || raw.startsWith("//")) {
    return null;
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f \\"<>`]/.test(raw)) {
    return null;
  }
  const pathEnd = raw.search(/[?#]/);
  const pathname = pathEnd === -1 ? raw : raw.slice(0, pathEnd);
  if (pathname.split("/").includes("new")) {
    return null;
  }
  return collapseLastVisitedPathname(pathname);
}

function readStoredLastVisitedRoute(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return normalizeLastVisitedRoute(
    window.localStorage.getItem(LAST_VISITED_ROUTE_STORAGE_KEY),
  );
}

function writeStoredLastVisitedRoute(route: unknown): void {
  if (typeof window === "undefined") {
    return;
  }
  const normalized = normalizeLastVisitedRoute(route);
  if (normalized === null) {
    window.localStorage.removeItem(LAST_VISITED_ROUTE_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(LAST_VISITED_ROUTE_STORAGE_KEY, normalized);
}

function hasLastVisitedRouteBridgeMethods(
  bridge: NoteHarborDesktop,
): bridge is LastVisitedRouteBridge {
  return (
    typeof bridge.getLastVisitedRoute === "function" &&
    typeof bridge.setLastVisitedRoute === "function"
  );
}

function getDesktopLastVisitedRouteBridge(): LastVisitedRouteBridge | null {
  if (typeof window === "undefined") {
    return null;
  }
  const bridge = window.noteHarborDesktop;
  if (!bridge || !hasLastVisitedRouteBridgeMethods(bridge)) {
    return null;
  }
  return bridge;
}

function routeFromLocation(
  location: VisitedLocation | null | undefined,
): string | null {
  if (!location) {
    return null;
  }
  const pathname = location.pathname ?? "";
  const search = location.search ?? "";
  const hash = location.hash ?? "";
  return normalizeLastVisitedRoute(`${pathname}${search}${hash}`);
}

// Persists every visited page and, when the app boots on `/`, restores the
// remembered one. On desktop the Tauri shell already loads the saved route
// as the WebView's initial URL (see `initial_app_url`), so the restore is a
// no-op there; it covers web builds and a missing initial URL.
function LastVisitedRouteSync() {
  const location = useLocation();
  const navigate = useNavigate();
  const restoredRef = useRef(false);
  const lastWrittenRouteRef = useRef<string | null>(null);

  useEffect(() => {
    const route = routeFromLocation(location);
    if (route === null) {
      return;
    }

    // A slideshow hash changes on every note, but the persisted route only
    // keeps the first-level pathname. Skip the localStorage write and the
    // desktop IPC round-trip when the stored value would not change.
    if (lastWrittenRouteRef.current === route) {
      return;
    }

    lastWrittenRouteRef.current = route;
    writeStoredLastVisitedRoute(route);
    getDesktopLastVisitedRouteBridge()
      ?.setLastVisitedRoute(route)
      .catch(() => {});
  }, [location.pathname, location.search, location.hash]); // eslint-disable-line react-hooks/exhaustive-deps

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
    const stored = readStoredLastVisitedRoute();
    if (stored) {
      void navigate(stored, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

export {
  collapseLastVisitedPathname,
  LAST_VISITED_ROUTE_STORAGE_KEY,
  LastVisitedRouteSync,
  MAX_LAST_VISITED_ROUTE_LENGTH,
  getDesktopLastVisitedRouteBridge,
  normalizeLastVisitedRoute,
  readStoredLastVisitedRoute,
  routeFromLocation,
  writeStoredLastVisitedRoute,
};
