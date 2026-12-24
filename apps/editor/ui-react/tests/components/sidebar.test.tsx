import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import sidebarAssertionsSupport from "./sidebar.assertions.support";
import sidebarSupport from "./sidebar.support";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      getCollections: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

const {
    CATALOG_ROUTES,
    CREATED_SHOWCASE_ID,
    LINKS,
    SHOWCASE_ROUTES,
    collectionAddButton,
    createShowcase,
    renderSidebar,
    setupTest,
    showcaseAddButton,
  } = sidebarSupport,
  { expectGroupMarker, expectPinnedVersionFooter } = sidebarAssertionsSupport,
  landmarkScenario = async function landmarkScenario(): Promise<void> {
    await renderSidebar(CATALOG_ROUTES.collection(1));

    expect(
      screen.getByRole("navigation", { name: "Sections" }),
    ).toBeInTheDocument();
  },
  linksIconsScenario = async function linksIconsScenario(): Promise<void> {
    const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    for (const label of LINKS) {
      expect(screen.getAllByRole("link", { name: label })).toHaveLength(1);
    }

    // Every destination and create action carries its own icon; the grip is
    // An extra icon in reorderable rows, not a replacement.
    expect(
      container.querySelectorAll(
        ":scope .sidebar-link .sidebar-ic:not(.sidebar-ic--grip) svg",
      ),
    ).toHaveLength(LINKS.length + 2);
    expect(collectionAddButton()).toBeInTheDocument();
    expect(showcaseAddButton()).toBeInTheDocument();
  },
  categoryMarkerScenario =
    async function categoryMarkerScenario(): Promise<void> {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        container.querySelectorAll(
          ":scope .sidebar-group-label .sidebar-group-ic svg",
        ),
      ).toHaveLength(2);
      expect(
        container.querySelectorAll(":scope .sidebar-link .sidebar-group-ic"),
      ).toHaveLength(0);

      expectGroupMarker(container, "sidebar-group-catalog", "Catalog");
      expectGroupMarker(container, "sidebar-group-showcases", "Showcases");
    },
  linksNavigateScenario =
    async function linksNavigateScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await user.click(screen.getByRole("link", { name: "Import / Export" }));

      expect(screen.getByTestId("pathname")).toHaveTextContent(
        CATALOG_ROUTES.importExport,
      );
    },
  createShowcaseFromSidebar = async function createShowcaseFromSidebar(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(showcaseAddButton());

    await waitFor(() => {
      expect(createShowcase).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        SHOWCASE_ROUTES.showcase(CREATED_SHOWCASE_ID),
      );
    });
  },
  showcaseCreateScenario =
    async function showcaseCreateScenario(): Promise<void> {
      const user = userEvent.setup();
      await renderSidebar(CATALOG_ROUTES.collection(1));

      await createShowcaseFromSidebar(user);

      expect(
        screen.getByRole("link", { name: "Showcase" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: /Unsaved showcase/ }),
      ).not.toBeInTheDocument();
    },
  failedCreateScenario = async function failedCreateScenario(): Promise<void> {
    const user = userEvent.setup();
    vi.mocked(createShowcase).mockRejectedValue(
      new Error("The server is unreachable."),
    );
    await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.click(showcaseAddButton());

    await expect(
      screen.findByText("The server is unreachable."),
    ).resolves.toBeInTheDocument();
    expect(screen.getByTestId("pathname")).toHaveTextContent(
      CATALOG_ROUTES.collection(1),
    );
  },
  linkFocusScenario = async function linkFocusScenario(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

    await user.click(screen.getByRole("link", { name: "Archive" }));

    // The rail is collapsed after the click, so focus belongs in the page.
    expect(document.activeElement).toBe(screen.getByTestId("page-anchor"));
    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
  },
  versionFooterScenario =
    async function versionFooterScenario(): Promise<void> {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      expectPinnedVersionFooter(container);
    },
  arrowAfterClickScenario =
    async function arrowAfterClickScenario(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await renderSidebar(CATALOG_ROUTES.collection(1));

      // Reproduces the report: click a destination, then press ↓. Focus is now
      // In the page, so the sidebar must not claim the key and open its cursor.
      await user.click(screen.getByRole("link", { name: "Archive" }));
      await user.keyboard("{ArrowDown}");

      expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
      expect(document.activeElement).toBe(screen.getByTestId("page-anchor"));
    },
  registerLandmarkTests = function registerLandmarkTests(): void {
    test("exposes a labelled navigation landmark", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, landmarkScenario);
    });

    test("renders one link and one icon per destination", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, linksIconsScenario);
    });

    test("gives each category a marker icon beside its name", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, categoryMarkerScenario);
    });
  },
  registerNavigationTests = function registerNavigationTests(): void {
    test("links navigate to the prefixed destinations", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, linksNavigateScenario);
    });

    test("`+ New showcase` creates the showcase and opens its view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, showcaseCreateScenario);
    });

    test("a failed showcase create reports it without leaving the rail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedCreateScenario);
    });
  },
  registerFocusTests = function registerFocusTests(): void {
    test("a link click moves focus into the page, off the rail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, linkFocusScenario);
    });

    test("renders the app version pinned at the bottom of the sidebar", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, versionFooterScenario);
    });

    test("after a link click, an arrow key does not reopen the rail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, arrowAfterClickScenario);
    });
  };

describe("sidebar navigation groups", () => {
  registerLandmarkTests();
  registerNavigationTests();
  registerFocusTests();
});
