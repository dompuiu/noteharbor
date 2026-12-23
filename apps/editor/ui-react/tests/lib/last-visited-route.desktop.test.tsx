import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import lastVisitedRouteModule from "../../src/lib/last-visited-route";
import runWithSetupModule from "../support/run-with-setup";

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
  HashNavigator = function HashNavigator(): JSX.Element {
    const navigate = useNavigate();

    return (
      <>
        <button
          onClick={() => {
            void (async (): Promise<void> => {
              await Promise.resolve();
              await navigate("/catalog/all-notes#slideshow/2");
            })();
          }}
          type="button"
        >
          note 2
        </button>
        <button
          onClick={() => {
            void (async (): Promise<void> => {
              await Promise.resolve();
              await navigate("/catalog/all-notes#slideshow/3");
            })();
          }}
          type="button"
        >
          note 3
        </button>
      </>
    );
  },
  DesktopRoutes = function DesktopRoutes(): JSX.Element {
    return (
      <Routes>
        <Route element={<LocationProbe />} path="*" />
      </Routes>
    );
  },
  renderWithSync = function renderWithSync(
    initialEntries: readonly string[],
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[...initialEntries]}>
        <LastVisitedRouteSync />
        <HashNavigator />
        <DesktopRoutes />
      </MemoryRouter>,
    );
  };

describe("last visited route sync in the desktop app", () => {
  test("persists page changes to localStorage and the desktop preference", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setLastVisitedRoute = vi
        .fn()
        .mockResolvedValue("/catalog/collections/1/view");
      vi.stubGlobal("noteHarborDesktop", {
        getLastVisitedRoute: vi.fn(async (): Promise<undefined> => {}),
        setLastVisitedRoute,
      });

      renderWithSync(["/catalog/collections/1/view"]);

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
    });
  });

  test("a hash-only walk does not rewrite the persisted route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setLastVisitedRoute = vi.fn(async () => {});
      vi.stubGlobal("noteHarborDesktop", {
        getLastVisitedRoute: vi.fn(async (): Promise<undefined> => {}),
        setLastVisitedRoute,
      });

      renderWithSync(["/catalog/all-notes"]);

      await waitFor(() => {
        expect(setLastVisitedRoute).toHaveBeenCalledWith("/catalog/all-notes");
      });

      expect(setLastVisitedRoute).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole("button", { name: "note 2" }));
      fireEvent.click(screen.getByRole("button", { name: "note 3" }));

      await waitFor(() => {
        expect(screen.getByTestId("location").textContent).toBe(
          "/catalog/all-notes#slideshow/3",
        );
      });

      expect(setLastVisitedRoute).toHaveBeenCalledTimes(1);
    });
  });

  test("restores the remembered page when booting on /", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const getLastVisitedRoute = vi
        .fn()
        .mockResolvedValue("/catalog/import-export");
      vi.stubGlobal("noteHarborDesktop", {
        getLastVisitedRoute,
        setLastVisitedRoute: vi.fn(async () => {}),
      });

      renderWithSync(["/"]);

      await waitFor(() => {
        expect(screen.getByTestId("location").textContent).toBe(
          "/catalog/import-export",
        );
      });

      expect(getLastVisitedRoute).toHaveBeenCalledTimes(1);
    });
  });

  test("restores from localStorage when no desktop bridge exists", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(
        LAST_VISITED_ROUTE_STORAGE_KEY,
        "/portfolio/showcases/2/view",
      );

      renderWithSync(["/"]);

      await waitFor(() => {
        expect(screen.getByTestId("location").textContent).toBe(
          "/portfolio/showcases/2/view",
        );
      });
    });
  });

  test("stays on / without a remembered page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderWithSync(["/"]);

      await waitFor(() => {
        expect(screen.getByTestId("location").textContent).toBe("/");
      });
    });
  });
});
