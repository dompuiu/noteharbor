/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcases support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { useLocation } from "@solidjs/router";
import { render, screen } from "./support/solid-testing-library";
import type { JSX } from "@solidjs/web";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import showcaseAppModule from "./support/showcase-app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import routesModule from "../src/lib/routes";
import showcasesModule from "../src/lib/showcases";
import { vi } from "vitest";

const { CATALOG_ROUTES, SHOWCASE_ROUTES } = routesModule,
  {
    createShowcase,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
  } = apiModule,
  { makeCollection, makeShowcase } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  CREATED_SHOWCASE_ID = 9,
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return renderShowcaseRoute(
      path,
      (children) => (
        <CollectionsProvider>
          <ShowcasesProvider>
            <ShellContent>{children()}</ShellContent>
          </ShowcasesProvider>
        </CollectionsProvider>
      ),
      LocationProbe,
    );
  },
  currentPath = function currentPath(): string {
    return screen.getByTestId("pathname").textContent;
  },
  openRenameForm = async function openRenameForm(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Rename showcase: Summer" }),
    );
    return screen.getByLabelText("Showcase name");
  },
  fillShowcaseName = async function fillShowcaseName(
    user: UserEvent,
    value: string,
  ): Promise<HTMLElement> {
    const field = await openRenameForm(user);
    await user.clear(field);
    await user.type(field, value);
    return field;
  },
  mockShowcaseTreeAndCategories =
    function mockShowcaseTreeAndCategories(): void {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [],
        showcase_id: 1,
      });
      vi.mocked(getCategories).mockResolvedValue({ categories: [] });
      vi.mocked(createShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: CREATED_SHOWCASE_ID, name: "Showcase" }),
      });
    },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 1, name: "Summer" }),
        makeShowcase({ id: 2, name: "Vienna" }),
      ],
    });
    mockShowcaseTreeAndCategories();
  },
  openDeleteConfirmation = async function openDeleteConfirmation(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Showcase actions" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete showcase…" }),
    );
    return screen.findByRole("dialog");
  },
  showcasesSupport = {
    CATALOG_ROUTES,
    CREATED_SHOWCASE_ID,
    SHOWCASE_ROUTES,
    currentPath,
    fillShowcaseName,
    openDeleteConfirmation,
    renderAt,
    setupTest,
  };

export default showcasesSupport;
