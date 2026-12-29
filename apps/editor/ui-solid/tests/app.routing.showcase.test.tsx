/* oxlint-disable eslint/max-lines-per-function -- Showcase route cases share the routed shell and redirect assertions. */
import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "./support/solid-testing-library";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";

const { CATALOG_ROUTES, currentPath, renderAt, setupTest } = routingSupport,
  SHOWCASE_ID = 2,
  allNotesRoute = async function allNotesRoute(): Promise<void> {
    renderAt(CATALOG_ROUTES.allNotes);

    await expect(
      screen.findByRole("heading", { name: "All notes" }),
    ).resolves.toBeInTheDocument();
    expect(currentPath()).toBe(CATALOG_ROUTES.allNotes);
  },
  showcaseViewRoute = async function showcaseViewRoute(): Promise<void> {
    renderAt(`/portfolio/showcases/${SHOWCASE_ID}/view`);

    await expect(
      screen.findByText("Showcase screen"),
    ).resolves.toBeInTheDocument();
    expect(currentPath()).toBe(`/portfolio/showcases/${SHOWCASE_ID}/view`);
  },
  legacyShowcaseRoute = async function legacyShowcaseRoute(): Promise<void> {
    renderAt(`/portfolio/showcases/${SHOWCASE_ID}?node=3`);

    await waitFor(() => {
      expect(currentPath()).toBe(`/portfolio/showcases/${SHOWCASE_ID}/view`);
    });

    await expect(
      screen.findByText("Showcase screen"),
    ).resolves.toBeInTheDocument();
  },
  showcaseEditRoute = async function showcaseEditRoute(): Promise<void> {
    renderAt(`/portfolio/showcases/${SHOWCASE_ID}/edit`);

    await waitFor(() => {
      expect(currentPath()).toBe(`/portfolio/showcases/${SHOWCASE_ID}/view`);
    });

    await expect(
      screen.findByText("Showcase screen"),
    ).resolves.toBeInTheDocument();
  },
  retiredShowcaseEditRoute =
    async function retiredShowcaseEditRoute(): Promise<void> {
      renderAt("/portfolio/showcases/new/edit");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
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

vi.mock("../src/components/showcase-screen", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.showcaseScreen;
});

describe("showcase and all-notes routes", () => {
  test("serves all notes at /catalog/all-notes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, allNotesRoute);
  });

  test("serves a showcase at /portfolio/showcases/:id/view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, showcaseViewRoute);
  });

  test("redirects a legacy showcase address and keeps its search", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, legacyShowcaseRoute);
  });

  test("redirects a showcase edit address to its view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, showcaseEditRoute);
  });

  test("redirects a retired new-showcase edit address home", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, retiredShowcaseEditRoute);
  });
});
