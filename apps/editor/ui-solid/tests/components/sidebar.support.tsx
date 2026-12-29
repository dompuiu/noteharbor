/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- The sidebar support suite mirrors the React scenarios and shares their fixtures and assertions. */
import type { JSX } from "@solidjs/web";
import { useLocation } from "@solidjs/router";
import { render, screen } from "../support/solid-testing-library";
import MemoryRouter from "../support/memory-router";
import Sidebar from "../../src/components/sidebar";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import reactiveModule from "../../src/lib/reactive";
import routesModule from "../../src/lib/routes";
import showcasesModule from "../../src/lib/showcases";
import toastModule from "../../src/components/toast";
import { vi } from "vitest";

const { CATALOG_ROUTES } = routesModule,
  { CollectionsProvider } = collectionsModule,
  {
    createCollection,
    createShowcase,
    getCollections,
    getShowcases,
    reorderCollections,
    reorderShowcases,
  } = apiModule,
  { makeCollection, makeShowcase } = fixturesModule,
  { ShowcasesProvider } = showcasesModule,
  { ToastProvider } = toastModule,
  CREATED_SHOWCASE_ID = 9,
  withShowcaseNoteCount = function withShowcaseNoteCount(
    overrides: Readonly<Partial<DomainTypes.Showcase>>,
    noteCount?: unknown,
  ): DomainTypes.Showcase {
    const showcase = makeShowcase(overrides);
    Reflect.set(showcase, "note_count", noteCount);
    return showcase;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  requireElement = function requireElement(
    element: LockedElement | null | undefined,
  ): Element {
    if (!element) {
      throw new Error("expected element");
    }
    return domTypeGuards.requireElement(element);
  },
  requireHtmlElement = function requireHtmlElement(
    element: LockedElement | null | undefined,
  ): HTMLElement {
    if (!(element instanceof HTMLElement)) {
      throw new TypeError("expected HTMLElement");
    }
    return element;
  },
  TestProviders = function TestProviders(properties: {
    readonly children?: ReadonlyContent;
  }): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>{properties.children}</ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  SidebarProviders = function SidebarProviders(properties: {
    readonly children?: ReadonlyContent;
  }): JSX.Element {
    return (
      <ToastProvider>
        <TestProviders>{properties.children}</TestProviders>
      </ToastProvider>
    );
  },
  renderSidebarView = function renderSidebarView(path: string): SidebarView {
    const pageFocus = reactiveModule.createPageFocusController(),
      view = render(() => (
        <MemoryRouter initialEntries={[path]}>
          <LocationProbe />
          <SidebarProviders>
            <Sidebar pageFocus={pageFocus} />
          </SidebarProviders>
          <main>
            <span
              class="page-focus-anchor"
              data-testid="page-anchor"
              ref={(element: LockedHTMLElement | null): void => {
                pageFocus.setAnchor(element);
              }}
              tabindex={-1}
            />
          </main>
        </MemoryRouter>
      ));
    return { ...view, pageFocus };
  },
  renderSidebar = async function renderSidebar(
    path: string,
  ): Promise<SidebarView> {
    const view = renderSidebarView(path);
    await screen.findByRole("link", { name: "Summer" });
    await screen.findByRole("link", { name: "Default" });
    return view;
  },
  showcaseAddButton = function showcaseAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "New showcase" });
  },
  showcaseLabels = function showcaseLabels(
    container: LockedElement,
  ): readonly (string | null)[] {
    return Array.from(
      container.querySelectorAll(
        ':scope .sidebar-group[aria-labelledby="sidebar-group-showcases"] .sidebar-link-label',
      ),
      (element: { readonly textContent: string | null }) => element.textContent,
    );
  },
  mockSidebarData = function mockSidebarData(): void {
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 1, name: "Summer", note_count: 7 }),
        withShowcaseNoteCount({ id: 2, name: "Vienna" }),
      ],
    });
    vi.mocked(createShowcase).mockResolvedValue({
      showcase: makeShowcase({ id: CREATED_SHOWCASE_ID, name: "Showcase" }),
    });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 2 }),
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
      ],
    });
    vi.mocked(createCollection).mockResolvedValue({
      collection: makeCollection({ id: 9, name: "Collection" }),
    });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(reorderCollections).mockReset();
    vi.mocked(reorderShowcases).mockReset();
    localStorage.clear();
    mockSidebarData();
  },
  sidebarSupport = {
    CATALOG_ROUTES,
    createCollection,
    createShowcase,
    getCollections,
    getShowcases,
    makeCollection,
    makeShowcase,
    renderSidebar,
    reorderCollections,
    reorderShowcases,
    requireElement,
    requireHtmlElement,
    setupTest,
    showcaseAddButton,
    showcaseLabels,
    withShowcaseNoteCount,
  };

type SidebarView = ReturnType<typeof render> & {
  readonly pageFocus: ReturnType<
    typeof reactiveModule.createPageFocusController
  >;
};

export default sidebarSupport;
