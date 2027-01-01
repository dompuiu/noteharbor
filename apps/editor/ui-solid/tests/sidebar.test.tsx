/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects -- Sidebar scenarios share shell fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@solidjs/testing-library";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";
import sidebarPinModule from "../src/lib/sidebar-pin";
import solidHarness from "./support/solid-harness";

const { createShowcase, getShowcases, reorderShowcases } = apiModule,
  { makeCollection, makeShowcase } = fixturesModule,
  { CATALOG_ROUTES } = routesModule,
  { sidebarPinStorageKey } = sidebarPinModule,
  { currentPath, renderAt, setupTest } = routingSupport,
  { flushStagedWrites } = solidHarness,
  COLLECTION_ID = 1,
  FIRST_SHOWCASE_ID = 2,
  SECOND_SHOWCASE_ID = 1,
  NEW_SHOWCASE_ID = 3,
  requireDock = function requireDock(): HTMLElement {
    const navigation = screen.getByRole("navigation", { name: "Sections" }),
      dock = navigation.parentElement;
    if (!dock) {
      throw new Error("Sidebar dock is missing.");
    }
    return dock;
  },
  mockTwoShowcases = function mockTwoShowcases(): void {
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: FIRST_SHOWCASE_ID, name: "Summer" }),
        makeShowcase({ id: SECOND_SHOWCASE_ID, name: "Winter" }),
      ],
    });
  },
  runHoverFocusStaysClosedAndPin =
    async function runHoverFocusStaysClosedAndPin(): Promise<void> {
      renderAt(CATALOG_ROUTES.collection(COLLECTION_ID));
      await screen.findByRole("link", { name: "Default" });
      const dock = requireDock(),
        nav = screen.getByRole("navigation", { name: "Sections" }),
        pinButton = screen.getByRole("button", { name: "Pin sidebar" });

      fireEvent.mouseEnter(dock);
      flushStagedWrites();

      expect(dock).not.toHaveClass("sidebar-dock--open");
      expect(document.activeElement).toHaveTextContent("Default");

      fireEvent.click(nav);
      fireEvent.mouseLeave(dock);
      flushStagedWrites();

      expect(dock).not.toHaveClass("sidebar-dock--open");

      fireEvent.focusIn(nav);
      fireEvent.focusOut(nav, { relatedTarget: document.body });
      flushStagedWrites();

      expect(dock).not.toHaveClass("sidebar-dock--open");

      fireEvent.click(pinButton);
      flushStagedWrites();

      expect(dock).toHaveClass("sidebar-dock--pinned");
      expect(pinButton).toHaveAttribute("aria-pressed", "true");
      expect(pinButton).toHaveAttribute("title", "Unpin sidebar");
      expect(localStorage.getItem(sidebarPinStorageKey)).toBe("true");

      fireEvent.click(pinButton);
      flushStagedWrites();

      expect(dock).not.toHaveClass("sidebar-dock--pinned");
      expect(pinButton).toHaveAttribute("aria-pressed", "false");
      expect(localStorage.getItem(sidebarPinStorageKey)).toBe("false");
    },
  runNewCollection = async function runNewCollection(): Promise<void> {
    renderAt(CATALOG_ROUTES.collection(COLLECTION_ID));
    await screen.findByRole("link", { name: "Default" });

    fireEvent.click(screen.getByRole("button", { name: "New collection" }));

    await waitFor(() => {
      expect(currentPath()).toBe("/catalog/collections/new/edit");
    });

    await expect(
      screen.findByRole("link", { name: "Unsaved collection: Collection" }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText("Unsaved")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "All notes" }));

    await expect(
      screen.findByText("Collection draft discarded."),
    ).resolves.toBeInTheDocument();
  },
  runNewShowcase = async function runNewShowcase(): Promise<void> {
    renderAt(CATALOG_ROUTES.collection(COLLECTION_ID));
    await screen.findByRole("link", { name: "Default" });
    vi.mocked(createShowcase).mockResolvedValue({
      showcase: makeShowcase({ id: NEW_SHOWCASE_ID, name: "Fresh" }),
    });

    fireEvent.click(screen.getByRole("button", { name: "New showcase" }));

    await waitFor(() => {
      expect(currentPath()).toBe(
        `/portfolio/showcases/${NEW_SHOWCASE_ID}/view`,
      );
    });

    await expect(
      screen.findByText("Showcase screen"),
    ).resolves.toBeInTheDocument();
  },
  runShowcaseCreateError =
    async function runShowcaseCreateError(): Promise<void> {
      renderAt(CATALOG_ROUTES.collection(COLLECTION_ID));
      await screen.findByRole("link", { name: "Default" });
      vi.mocked(createShowcase).mockRejectedValue(
        new Error("The server is busy."),
      );

      fireEvent.click(screen.getByRole("button", { name: "New showcase" }));

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "The server is busy.",
      );

      vi.mocked(createShowcase).mockRejectedValue("plain failure");

      fireEvent.click(screen.getByRole("button", { name: "New showcase" }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "Could not create the showcase.",
        );
      });
    },
  runShowcaseReorder = async function runShowcaseReorder(): Promise<void> {
    mockTwoShowcases();
    vi.mocked(reorderShowcases).mockResolvedValue({ showcases: [] });
    renderAt(CATALOG_ROUTES.collection(COLLECTION_ID));
    await screen.findByRole("link", { name: "Summer" });

    fireEvent.click(screen.getByRole("button", { name: "Move Summer down" }));

    await waitFor(() => {
      expect(reorderShowcases).toHaveBeenCalledWith([
        SECOND_SHOWCASE_ID,
        FIRST_SHOWCASE_ID,
      ]);
    });
  },
  runShowcaseCollections = function runShowcaseCollections(): void {
    vi.mocked(apiModule.getCollections).mockResolvedValue({
      collections: [makeCollection({ id: COLLECTION_ID, name: "Default" })],
    });
  };

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/showcase-screen", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.showcaseScreen;
});

describe("sidebar interactions", () => {
  test("focuses on hover, closes when the pointer leaves and toggles pinning", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runHoverFocusStaysClosedAndPin);
  });

  test("starts a new collection draft and discards it when leaving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNewCollection);
  });

  test("creates a new showcase and opens it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNewShowcase);
  });

  test("reports showcase creation errors through the toast host", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runShowcaseCreateError);
  });

  test("reorders showcase rows from the sidebar", async () => {
    expect.hasAssertions();

    await runWithSetupModule((): void => {
      runShowcaseCollections();
      setupTest();
    }, runShowcaseReorder);
  });
});
