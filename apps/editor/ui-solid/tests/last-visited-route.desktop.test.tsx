import {
  createRouter,
  defineRoutes,
  memoryHistory,
  useLocation,
  useNavigate,
} from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import lastVisitedRouteModule from "../src/lib/last-visited-route";

const { LAST_VISITED_ROUTE_STORAGE_KEY, LastVisitedRouteSync } =
    lastVisitedRouteModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <output data-testid="location">
        {`${location.pathname}${location.search}${location.hash}`}
      </output>
    );
  },
  HashButton = function HashButton(properties: {
    readonly label: string;
    readonly target: string;
  }): JSX.Element {
    const navigate = useNavigate();
    return (
      <button
        onClick={() => {
          navigate(properties.target);
        }}
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  HashNavigator = function HashNavigator(): JSX.Element {
    return (
      <>
        <HashButton label="note 2" target="/catalog/all-notes#slideshow/2" />
        <HashButton label="note 3" target="/catalog/all-notes#slideshow/3" />
      </>
    );
  },
  routes = defineRoutes([{ component: LocationProbe, path: "*" }]),
  // eslint-disable-next-line max-lines-per-function -- assembles the router, sync, and probes.
  renderWithSync = function renderWithSync(
    initial: string,
  ): ReturnType<typeof render> {
    const Router = createRouter({
      history: memoryHistory(initial),
      routes,
      scrollRestoration: false,
    });
    return render(() => {
      const routerView = (
        <Router>
          {(properties: Readonly<{ readonly children?: ReadonlyContent }>) => {
            const content = (
              <>
                <LastVisitedRouteSync />
                <HashNavigator />
                {properties.children}
              </>
            );
            return content;
          }}
        </Router>
      );
      return routerView;
    });
  },
  expectLocation = function expectLocation(path: string): void {
    expect(screen.getByTestId("location").textContent).toBe(path);
  },
  clickHashNotes = function clickHashNotes(): void {
    fireEvent.click(screen.getByRole("button", { name: "note 2" }));
    fireEvent.click(screen.getByRole("button", { name: "note 3" }));
  },
  stubPersistingBridge = function stubPersistingBridge(): ReturnType<
    typeof vi.fn
  > {
    const setLastVisitedRoute = vi
      .fn()
      .mockResolvedValue("/catalog/collections/1/view");
    vi.stubGlobal("noteHarborDesktop", {
      getLastVisitedRoute: vi
        .fn<() => Promise<undefined>>()
        .mockResolvedValue(void 0),
      setLastVisitedRoute,
    });
    return setLastVisitedRoute;
  },
  stubSetOnlyBridge = function stubSetOnlyBridge(): ReturnType<typeof vi.fn> {
    const setLastVisitedRoute = vi
      .fn<() => Promise<void>>()
      .mockResolvedValue();
    vi.stubGlobal("noteHarborDesktop", {
      getLastVisitedRoute: vi
        .fn<() => Promise<undefined>>()
        .mockResolvedValue(void 0),
      setLastVisitedRoute,
    });
    return setLastVisitedRoute;
  },
  runPersists = async function runPersists(): Promise<void> {
    const setLastVisitedRoute = stubPersistingBridge();

    renderWithSync("/catalog/collections/1/view");

    await waitFor(() => {
      expect(localStorage.getItem(LAST_VISITED_ROUTE_STORAGE_KEY)).toBe(
        "/catalog/collections/1/view",
      );
    });
    await waitFor(() => {
      expect(setLastVisitedRoute).toHaveBeenCalledWith(
        "/catalog/collections/1/view",
      );
    });
  },
  runHashWalk = async function runHashWalk(): Promise<void> {
    const setLastVisitedRoute = stubSetOnlyBridge();

    renderWithSync("/catalog/all-notes");

    await waitFor(() => {
      expect(setLastVisitedRoute).toHaveBeenCalledWith("/catalog/all-notes");
    });

    expect(setLastVisitedRoute).toHaveBeenCalledTimes(1);

    clickHashNotes();

    await waitFor(() => {
      expectLocation("/catalog/all-notes#slideshow/3");
    });

    expect(setLastVisitedRoute).toHaveBeenCalledTimes(1);
  },
  runRestores = async function runRestores(): Promise<void> {
    const getLastVisitedRoute = vi
      .fn()
      .mockResolvedValue("/catalog/import-export");
    vi.stubGlobal("noteHarborDesktop", {
      getLastVisitedRoute,
      setLastVisitedRoute: vi.fn<() => Promise<void>>().mockResolvedValue(),
    });

    renderWithSync("/");

    await waitFor(() => {
      expectLocation("/catalog/import-export");
    });

    expect(getLastVisitedRoute).toHaveBeenCalledTimes(1);
  };

describe("last visited route sync in the desktop app", () => {
  test("persists page changes to localStorage and the desktop preference", async () => {
    expect.hasAssertions();

    setupTest();
    await runPersists();
  });
});

describe("last visited route sync in the desktop app part 2", () => {
  test("a hash-only walk does not rewrite the persisted route", async () => {
    expect.hasAssertions();

    setupTest();
    await runHashWalk();
  });
});

describe("last visited route sync in the desktop app part 3", () => {
  test("restores the remembered page when booting on /", async () => {
    expect.hasAssertions();

    setupTest();
    await runRestores();
  });
});

describe("last visited route sync in the desktop app part 4", () => {
  test("restores from localStorage when no desktop bridge exists", async () => {
    expect.hasAssertions();

    setupTest();
    localStorage.setItem(
      LAST_VISITED_ROUTE_STORAGE_KEY,
      "/portfolio/showcases/2/view",
    );

    renderWithSync("/");

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe(
        "/portfolio/showcases/2/view",
      );
    });
  });
});

describe("last visited route sync in the desktop app part 5", () => {
  test("stays on / without a remembered page", async () => {
    expect.hasAssertions();

    setupTest();

    renderWithSync("/");

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/");
    });
  });
});
