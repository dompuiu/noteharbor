import { describe, expect, test, vi } from "vitest";
import type routeScreensModule from "../../src/components/app-route-screens";

interface RouteScreensModule {
  readonly default: typeof routeScreensModule;
}

const loaded = vi.hoisted(() => [] as string[]),
  mockScreen = function mockScreen(): { readonly default: () => undefined } {
    return { default: (): undefined => undefined };
  },
  loadModule = async function loadModule(): Promise<
    RouteScreensModule["default"]
  > {
    vi.resetModules();
    loaded.length = 0;
    const namespace = await import("../../src/components/app-route-screens");
    return namespace.default;
  },
  loadRouteScreens = async function loadRouteScreens(): Promise<void> {
    const routeScreens = await loadModule();
    await routeScreens.preloadRouteScreens();
  },
  expectEveryScreenLoaded = function expectEveryScreenLoaded(): void {
    const expected = [
      "all-notes",
      "collection",
      "import",
      "note-edit",
      "showcase",
    ];

    expect(
      loaded.toSorted((left, right) => left.localeCompare(right)),
    ).toStrictEqual(expected);
  },
  expectIdlePrefetch = async function expectIdlePrefetch(): Promise<void> {
    const requestIdleCallback = vi.fn(),
      routeScreens = await loadModule();

    vi.stubGlobal("requestIdleCallback", requestIdleCallback);
    routeScreens.scheduleRoutePrefetch();

    expect(requestIdleCallback).toHaveBeenCalledTimes(1);
    expect(requestIdleCallback.mock.calls[0][1]).toStrictEqual({
      timeout: 1000,
    });
    expect(loaded).toStrictEqual([]);
  },
  expectTimeoutPrefetch =
    async function expectTimeoutPrefetch(): Promise<void> {
      const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout"),
        routeScreens = await loadModule();

      Reflect.deleteProperty(globalThis, "requestIdleCallback");
      routeScreens.scheduleRoutePrefetch();

      expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 0);
      expect(loaded).toStrictEqual([]);
    };

vi.mock("../../src/components/all-notes-screen", () => {
  loaded.push("all-notes");
  return mockScreen();
});
vi.mock("../../src/components/collection-screen", () => {
  loaded.push("collection");
  return mockScreen();
});
vi.mock("../../src/components/import-screen", () => {
  loaded.push("import");
  return mockScreen();
});
vi.mock("../../src/components/note-edit-form", () => {
  loaded.push("note-edit");
  return mockScreen();
});
vi.mock("../../src/components/showcase-screen", () => {
  loaded.push("showcase");
  return mockScreen();
});

describe("lazy route screens", () => {
  test("preloadRouteScreens loads every route screen", async () => {
    expect.hasAssertions();

    await loadRouteScreens();

    expectEveryScreenLoaded();
  });
});

describe("lazy route prefetch", () => {
  test("scheduleRoutePrefetch defers the load to an idle callback", async () => {
    expect.hasAssertions();

    await expectIdlePrefetch();
  });

  test("scheduleRoutePrefetch falls back to a timeout without idle callbacks", async () => {
    expect.hasAssertions();

    await expectTimeoutPrefetch();
  });
});
