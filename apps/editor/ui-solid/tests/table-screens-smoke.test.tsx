/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Screen smoke tests wire the router, API mocks and a windowed virtualizer. */
import {
  createRouter,
  defineRoutes,
  memoryHistory,
  useLocation,
} from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import AllNotesScreen from "../src/components/all-notes-screen";
import CollectionScreen from "../src/components/collection-screen";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import solidHarness from "./support/solid-harness";
import toastModule from "../src/components/toast";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});
vi.mock("../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./support/solid-virtualizer");
  return { default: virtualizerModule.default };
});

const { CollectionsProvider } = collectionsModule,
  { ToastProvider } = toastModule,
  { CATALOG_ROUTES } = routesModule,
  { getAllNotes, getCollections, getNotes, getTags } = apiModule,
  { makeCollection, makeNote, makeTag } = fixturesModule,
  { resolveStagedWrites, flushStagedWrites } = solidHarness,
  renderRouteChildren = function renderRouteChildren(
    properties: Readonly<{ children?: ReadonlyContent }>,
  ): JSX.Element {
    return <>{properties.children}</>;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <output data-testid="location">
        {location.pathname}
        {location.search}
        {location.hash}
      </output>
    );
  },
  renderRoute = function renderRoute(
    path: string,
    content: () => JSX.Element,
    pattern = "*",
  ): ReturnType<typeof render> {
    const Page = function Page(): JSX.Element {
        return (
          <ToastProvider>
            <CollectionsProvider>
              <LocationProbe />
              {content()}
            </CollectionsProvider>
          </ToastProvider>
        );
      },
      Router = createRouter({
        history: memoryHistory(path),
        routes: defineRoutes([{ component: Page, path: pattern }]),
        scrollRestoration: false,
      });
    return render(() => <Router>{renderRouteChildren}</Router>);
  },
  settleTimers = async function settleTimers(): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  },
  setupApi = function setupApi(): void {
    vi.clearAllMocks();
    localStorage.clear();
    Object.defineProperties(globalThis, {
      ResizeObserver: {
        configurable: true,
        value: fakeResizeObserver,
      },
    });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
        makeCollection({ id: 2, name: "Archive", note_count: 1 }),
      ],
    });
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [
        makeNote({
          collection_id: 1,
          denomination: "One Leu",
          display_order: 1,
          id: 1,
          tags: [makeTag({ id: 1, name: "silver" })],
        }),
        makeNote({
          collection_id: 1,
          denomination: "Two Lei",
          display_order: 2,
          id: 2,
          serial: "SER-2",
        }),
        makeNote({
          collection_id: 2,
          denomination: "Three Lei",
          display_order: 1,
          id: 3,
          tags: [makeTag({ id: 2, name: "rare" })],
        }),
      ],
    });
    vi.mocked(getNotes).mockResolvedValue({
      notes: [
        makeNote({
          collection_id: 1,
          denomination: "One Leu",
          display_order: 1,
          id: 1,
        }),
        makeNote({
          collection_id: 1,
          denomination: "Two Lei",
          display_order: 2,
          id: 2,
        }),
      ],
    });
    vi.mocked(getTags).mockResolvedValue({
      tags: [makeTag({ id: 1, name: "silver" })],
    });
  },
  runAllNotesSmoke = async function runAllNotesSmoke(): Promise<void> {
    setupApi();
    const first = renderRoute("/catalog/all-notes", () => <AllNotesScreen />);
    await resolveStagedWrites();
    await settleTimers();
    await resolveStagedWrites();
    flushStagedWrites();

    expect(
      screen.getByRole("heading", { name: "All notes" }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole("row").length).toBeGreaterThan(0);

    first.unmount();
  },
  runCollectionSmoke = async function runCollectionSmoke(): Promise<void> {
    setupApi();
    const second = renderRoute(
      CATALOG_ROUTES.collection(1),
      () => <CollectionScreen mode="view" />,
      "/catalog/collections/:id/view",
    );
    await resolveStagedWrites();
    await settleTimers();
    await resolveStagedWrites();
    flushStagedWrites();

    expect(
      screen.getByRole("heading", { name: "Default" }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole("row").length).toBeGreaterThan(0);
    expect(document.querySelector(".table-footer-summary")?.textContent).toBe(
      "Showing 2 of 2 notes · sorted by # ascending",
    );

    second.unmount();
  };

describe("table screens smoke", () => {
  test("renders all notes rows and collection rows", async () => {
    expect.hasAssertions();

    await runAllNotesSmoke();
    await runCollectionSmoke();
  });

  test("renders the collection screen without strict-read warnings", async () => {
    expect.hasAssertions();

    setupApi();
    const warnings: unknown[][] = [],
      warn = vi
        .spyOn(console, "warn")
        .mockImplementation((...arguments_: unknown[]) => {
          warnings.push(arguments_);
        }),
      rendered = renderRoute(
        CATALOG_ROUTES.collection(1),
        () => <CollectionScreen mode="view" />,
        "/catalog/collections/:id/view",
      );
    await resolveStagedWrites();
    await settleTimers();
    await resolveStagedWrites();
    flushStagedWrites();

    expect(
      warnings.filter((arguments_) =>
        String(arguments_[0]).includes("STRICT_READ_UNTRACKED"),
      ),
    ).toStrictEqual([]);
    expect(document.querySelector(".table-focus-anchor")).not.toHaveAttribute(
      "aria-hidden",
    );

    warn.mockRestore();
    rendered.unmount();
  });
});
