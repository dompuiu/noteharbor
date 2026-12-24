import { type JSX, type RefObject, createRef } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import Sidebar from "../../src/components/sidebar";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import routesModule from "../../src/lib/routes";
import showcasesModule from "../../src/lib/showcases";
import sidebarPinModule from "../../src/lib/sidebar-pin";
import toastModule from "../../src/components/toast";
import { vi } from "vitest";

const { CATALOG_ROUTES, DEFAULT_DESTINATION, SHOWCASE_ROUTES } = routesModule,
  { CollectionsProvider, useCollections } = collectionsModule,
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
  { sidebarPinStorageKey } = sidebarPinModule,
  EDITED_NOTE_ID = 7,
  CREATED_SHOWCASE_ID = 9,
  LANDED_NOTE_COUNT = 12,
  REORDERABLE_ROW_COUNT = 4,
  LONG_NAME_WORD_REPEAT_COUNT = 20,
  THIRD_COLLECTION_ID = 3,
  LINKS = [
    "All notes",
    "Default",
    "Archive",
    "Import / Export",
    "Summer",
    "Vienna",
  ],
  withShowcaseNoteCount = function withShowcaseNoteCount(
    overrides: Readonly<Partial<DomainTypes.Showcase>>,
    noteCount?: unknown,
  ): DomainTypes.Showcase {
    const showcase = makeShowcase(overrides);
    Reflect.set(showcase, "note_count", noteCount);
    return showcase;
  },
  withCollectionNoteCount = function withCollectionNoteCount(
    overrides: Readonly<Partial<DomainTypes.Collection>>,
    noteCount?: unknown,
  ): DomainTypes.Collection {
    const collection = makeCollection(overrides);
    Reflect.set(collection, "note_count", noteCount);
    return collection;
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
  TestProviders = function TestProviders({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>{children}</ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  SidebarProviders = function SidebarProviders({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <ToastProvider>
        <TestProviders>{children}</TestProviders>
      </ToastProvider>
    );
  },
  // Mirrors App's shell: the sidebar sits beside a main region whose first
  // Child is the inert focus anchor that Escape hands focus to.
  renderSidebarView = function renderSidebarView(path: string): SidebarView {
    const pageFocusReference = createRef<HTMLSpanElement>(),
      view = render(
        <MemoryRouter initialEntries={[path]}>
          <LocationProbe />
          <SidebarProviders>
            <Sidebar pageFocusRef={pageFocusReference} />
          </SidebarProviders>
          <main>
            <span
              className="page-focus-anchor"
              data-testid="page-anchor"
              ref={pageFocusReference}
              tabIndex={-1}
            />
          </main>
        </MemoryRouter>,
      );
    return { ...view, pageFocusRef: pageFocusReference };
  },
  renderSidebar = async function renderSidebar(
    path: string,
  ): Promise<SidebarView> {
    const view = renderSidebarView(path);

    // Wait for the data-driven rows before interacting.
    await screen.findByRole("link", { name: "Summer" });
    await screen.findByRole("link", { name: "Default" });
    return view;
  },
  showcaseAddButton = function showcaseAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "New showcase" });
  },
  collectionAddButton = function collectionAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "New collection" });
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
  collectionLabels = function collectionLabels(
    container: LockedElement,
  ): readonly (string | null)[] {
    return Array.from(
      container.querySelectorAll(
        ':scope .sidebar-group[aria-labelledby="sidebar-group-catalog"] .sidebar-link-label',
      ),
      (element: { readonly textContent: string | null }) => element.textContent,
    );
  },
  renderSidebarWithUser = async function renderSidebarWithUser(): Promise<
    ReturnType<typeof render> & {
      readonly pageFocusRef: RefObject<HTMLSpanElement | null>;
      readonly user: UserEvent;
    }
  > {
    const user = userEvent.setup(),
      view = await renderSidebar(CATALOG_ROUTES.collection(1));
    return { ...view, user };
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
    // `clearAllMocks` keeps implementations; a rejected reorder set by one test
    // Must not outlive it.
    vi.mocked(reorderCollections).mockReset();
    vi.mocked(reorderShowcases).mockReset();
    localStorage.clear();
    mockSidebarData();
  },
  sidebarSupport = {
    CATALOG_ROUTES,
    CREATED_SHOWCASE_ID,
    CollectionsProvider,
    DEFAULT_DESTINATION,
    EDITED_NOTE_ID,
    LANDED_NOTE_COUNT,
    LINKS,
    LONG_NAME_WORD_REPEAT_COUNT,
    LocationProbe,
    REORDERABLE_ROW_COUNT,
    SHOWCASE_ROUTES,
    ShowcasesProvider,
    SidebarProviders,
    THIRD_COLLECTION_ID,
    TestProviders,
    ToastProvider,
    collectionAddButton,
    collectionLabels,
    createCollection,
    createShowcase,
    getCollections,
    getShowcases,
    makeCollection,
    makeShowcase,
    renderSidebar,
    renderSidebarWithUser,
    reorderCollections,
    reorderShowcases,
    requireElement,
    requireHtmlElement,
    setupTest,
    showcaseAddButton,
    showcaseLabels,
    sidebarPinStorageKey,
    useCollections,
    withCollectionNoteCount,
    withShowcaseNoteCount,
  };

type SidebarView = ReturnType<typeof render> & {
  readonly pageFocusRef: RefObject<HTMLSpanElement | null>;
};

export default sidebarSupport;
