import { type Accessor, createEffect, createMemo } from "solid-js";
import { type Navigator, useLocation, useNavigate } from "@solidjs/router";
import type DesktopTypes from "../types/desktop";
import type { JSX } from "@solidjs/web";

// The last visited page, remembered like the Tauri window position so the
// Next launch opens where the previous session left off. Web builds keep it
// In `localStorage`; the desktop shell additionally persists it file-backed
// Through `globalThis.noteHarborDesktop`.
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
  numericViewRoute = function numericViewRoute(
    id: string,
    basePath: string,
  ): string | undefined {
    if (!/^[1-9][0-9]*$/.test(id)) {
      return undefined;
    }
    return `${basePath}/${id}/view`;
  },
  collectionLastVisitedRoute = function collectionLastVisitedRoute(
    pathname: string,
  ): string | undefined {
    const match = COLLECTION_LAST_VISITED_ROUTE.exec(pathname);
    if (!match) {
      return undefined;
    }
    return numericViewRoute(match[1], "/catalog/collections");
  },
  showcaseLastVisitedRoute = function showcaseLastVisitedRoute(
    pathname: string,
  ): string | undefined {
    const match = SHOWCASE_LAST_VISITED_ROUTE.exec(pathname);
    if (!match) {
      return undefined;
    }
    return numericViewRoute(match[1], "/portfolio/showcases");
  },
  collapseLastVisitedPathname = function collapseLastVisitedPathname(
    pathname: string,
  ): string | undefined {
    const exactRoute = LAST_VISITED_EXACT_ROUTES[pathname];
    if (exactRoute) {
      return exactRoute;
    }
    {
      const collectionRoute = collectionLastVisitedRoute(pathname);
      if (collectionRoute !== undefined) {
        return collectionRoute;
      }
    }
    return showcaseLastVisitedRoute(pathname);
  },
  isValidStoredLastVisitedRoute = function isValidStoredLastVisitedRoute(
    raw: string,
  ): boolean {
    if (
      !raw ||
      raw.length > MAX_LAST_VISITED_ROUTE_LENGTH ||
      !raw.startsWith("/") ||
      raw.startsWith("//")
    ) {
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
    if (
      !isValidStoredLastVisitedRoute(raw) ||
      pathname.split("/").includes("new")
    ) {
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
    if (normalized === undefined) {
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
    location?: VisitedLocation,
  ): string | undefined {
    if (!location) {
      return undefined;
    }
    const pathname = location.pathname ?? "",
      search = location.search ?? "",
      hash = location.hash ?? "";
    return normalizeLastVisitedRoute(`${pathname}${search}${hash}`);
  },
  restoreDesktopLastVisitedRoute =
    async function restoreDesktopLastVisitedRoute(
      bridge: LastVisitedRouteBridge,
      navigate: Navigator,
    ): Promise<void> {
      const applyStoredRoute = function applyStoredRoute(
        stored: string | undefined,
      ): void {
        const route = normalizeLastVisitedRoute(stored);
        if (route !== undefined && route !== "") {
          navigate(route, { replace: true });
        }
      };

      try {
        applyStoredRoute(await bridge.getLastVisitedRoute());
      } catch {
        // A missing or failed desktop preference read leaves the app on `/`.
      }
    },
  restoreStoredLastVisitedRoute = function restoreStoredLastVisitedRoute(
    navigate: Navigator,
  ): void {
    const stored = readStoredLastVisitedRoute();
    if (stored !== undefined && stored !== "") {
      navigate(stored, { replace: true });
    }
  },
  restoreLastVisitedRoute = async function restoreLastVisitedRoute(
    pathname: string,
    navigate: Navigator,
  ): Promise<void> {
    if (pathname !== "/") {
      return;
    }
    const bridge = getDesktopLastVisitedRouteBridge();
    if (bridge) {
      await restoreDesktopLastVisitedRoute(bridge, navigate);
      return;
    }
    restoreStoredLastVisitedRoute(navigate);
  },
  persistDesktopLastVisitedRoute =
    async function persistDesktopLastVisitedRoute(
      route: string,
    ): Promise<void> {
      const persisted =
        getDesktopLastVisitedRouteBridge()?.setLastVisitedRoute(route);
      if (!persisted) {
        return;
      }
      try {
        await persisted;
      } catch {
        // A failed desktop preference write must not disturb navigation.
      }
    },
  usePersistVisitedRoute = function usePersistVisitedRoute(
    route: Accessor<string | undefined>,
  ): void {
    const lastWritten: { value?: string } = {};

    createEffect(route, (current) => {
      if (current === undefined || lastWritten.value === current) {
        return;
      }

      lastWritten.value = current;
      writeStoredLastVisitedRoute(current);
      void persistDesktopLastVisitedRoute(current);
    });
  },
  useRestoreVisitedRoute = function useRestoreVisitedRoute(
    pathname: Accessor<string>,
    navigate: Navigator,
  ): void {
    let isRestored = false;

    createEffect(pathname, (current) => {
      if (isRestored) {
        return;
      }
      isRestored = true;
      void restoreLastVisitedRoute(current, navigate);
    });
  },
  // Persists every visited page and, when the app boots on `/`, restores the
  // Remembered one.
  LastVisitedRouteSync = function LastVisitedRouteSync(): JSX.Element {
    const location = useLocation(),
      navigate = useNavigate(),
      route = createMemo(() => routeFromLocation(location)),
      pathname = createMemo(() => location.pathname);

    usePersistVisitedRoute(route);
    useRestoreVisitedRoute(pathname, navigate);
    return <></>;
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
  readonly pathname?: string;
  readonly search?: string;
  readonly hash?: string;
}

type LastVisitedRouteBridge = DesktopTypes.NoteHarborDesktop & {
  readonly getLastVisitedRoute: NonNullable<
    DesktopTypes.NoteHarborDesktop["getLastVisitedRoute"]
  >;
  readonly setLastVisitedRoute: NonNullable<
    DesktopTypes.NoteHarborDesktop["setLastVisitedRoute"]
  >;
};

export default lastVisitedRouteModule;
