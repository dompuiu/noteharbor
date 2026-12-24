import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { getCollections, reorderCollections } = apiModule,
  { makeCollection } = fixturesModule,
  { CATALOG_ROUTES, EDITED_NOTE_ID, currentPath, renderAt, setupTest } =
    routingSupport,
  portfolioCategoriesFallsThrough =
    async function portfolioCategoriesFallsThrough(): Promise<void> {
      renderAt("/portfolio/categories");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    },
  portfolioGroupingsFallsThrough =
    async function portfolioGroupingsFallsThrough(): Promise<void> {
      renderAt("/portfolio/groupings");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    },
  rendersSidebarNavigationEvery =
    async function rendersSidebarNavigationEvery(): Promise<void> {
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByRole("navigation", { name: "Sections" }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Default" })).toBeInTheDocument();
    },
  emptyLibraryShowsEmpty =
    async function emptyLibraryShowsEmpty(): Promise<void> {
      vi.mocked(getCollections).mockResolvedValue({ collections: [] });
      renderAt(CATALOG_ROUTES.collections);

      await expect(
        screen.findByText(/No collections yet/),
      ).resolves.toBeInTheDocument();
      expect(currentPath()).toBe(CATALOG_ROUTES.collections);
    },
  noteEditorShowsEmpty = async function noteEditorShowsEmpty(): Promise<void> {
    vi.mocked(getCollections).mockResolvedValue({ collections: [] });
    renderAt(CATALOG_ROUTES.noteEdit(EDITED_NOTE_ID));

    await expect(
      screen.findByText(/No collections yet/),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
  },
  mockTwoCollectionShell = function mockTwoCollectionShell(): void {
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default" }),
        makeCollection({ id: 2, name: "Archive" }),
      ],
    });
  },
  failedSidebarReorderReaches =
    async function failedSidebarReorderReaches(): Promise<void> {
      const user = userEvent.setup();
      mockTwoCollectionShell();
      vi.mocked(reorderCollections).mockRejectedValue(
        new Error("The server is unreachable."),
      );

      renderAt(CATALOG_ROUTES.collection(1));

      await screen.findByRole("link", { name: "Archive" });
      await user.click(screen.getByRole("button", { name: "Move Archive up" }));

      // One card, from the shell's host: findByRole refuses a second.
      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "Couldn't save the new order — it was restored.",
      );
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

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.noteEditForm;
});

describe("retired destinations", () => {
  test("/portfolio/categories falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, portfolioCategoriesFallsThrough);
  });

  test("/portfolio/groupings falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, portfolioGroupingsFallsThrough);
  });

  test("renders the sidebar navigation on every route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, rendersSidebarNavigationEvery);
  });
});

describe("empty library", () => {
  test("an empty library shows the empty-library prompt on the collections home", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, emptyLibraryShowsEmpty);
  });

  test("the note editor shows the empty-library prompt, not a dead form", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, noteEditorShowsEmpty);
  });
});

describe("shell chrome", () => {
  test("a failed sidebar reorder reaches the shell's single toast host", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, failedSidebarReorderReaches);
  });
});
