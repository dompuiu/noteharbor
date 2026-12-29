/* oxlint-disable eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-catalog support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { useLocation } from "@solidjs/router";
import { expect, vi } from "vitest";
import { screen } from "./support/solid-testing-library";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import showcaseAppModule from "./support/showcase-app";
import routesModule from "../src/lib/routes";
import showcasesModule from "../src/lib/showcases";

const {
    getAllNotes,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    updateNote,
  } = apiModule,
  { makeCollection, makeNote, makeShowcase } = fixturesModule,
  { OWNED_NOTE, OWNED_NOTE_ID, PICKER_NOTE, catalogTree } =
    catalogFixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = shellModule,
  { ShowcasesProvider } = showcasesModule,
  { renderShowcaseRoute } = showcaseAppModule,
  requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <span data-testid="hash">{location.hash}</span>;
  },
  renderAt = function renderAt(
    path: string,
  ): ReturnType<typeof renderShowcaseRoute> {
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
  openShowcase = async function openShowcase(
    tree: readonly DomainTypes.ShowcaseNode[] = catalogTree(),
    hash = "",
  ): Promise<ReturnType<typeof renderShowcaseRoute>> {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: tree,
      showcase_id: 1,
    });
    const result = renderAt(`${SHOWCASE_ROUTES.showcase(1)}${hash}`);
    await screen.findByRole("heading", { name: "Summer" });
    return result;
  },
  expectNoteEditorOpen = function expectNoteEditorOpen(): void {
    const editor = screen.getByText("Note editor screen");

    expect(editor).toHaveAttribute("data-note-id", String(OWNED_NOTE_ID));
    expect(editor).toHaveAttribute("data-collection-id", "1");
    expect(editor).toHaveAttribute("data-show-counter", "false");
  },
  summary = function summary(container: LockedHTMLElement): Element | null {
    return container.querySelector(".showcase-filter-progress");
  },
  setupViewMocks = function setupViewMocks(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({
          catalog_entry_count: 4,
          entry_count: 4,
          id: 1,
          name: "My showcase",
          note_count: 0,
          owned_count: 3,
        }),
      ],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [PICKER_NOTE] });
  },
  mockUpdateNoteImplementation = function mockUpdateNoteImplementation(): void {
    vi.mocked(updateNote).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const returnValue = {
        note: makeNote({
          ...OWNED_NOTE,
          ...payload,
          id,
          tags: OWNED_NOTE.tags,
        }),
      };
      return returnValue;
    });
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    localStorage.clear();
    setupViewMocks();
    mockUpdateNoteImplementation();
  },
  layoutGroup = function layoutGroup(): HTMLElement {
    return screen.getByRole("group", { name: "Card layout" });
  },
  grid = function grid(): HTMLElement {
    return screen.getAllByTestId("showcase-grid")[0];
  },
  noteCard = function noteCard(name: string): HTMLElement {
    return screen.getByRole("button", { name });
  },
  catalogSupport = {
    expectNoteEditorOpen,
    grid,
    layoutGroup,
    noteCard,
    openShowcase,
    renderAt,
    requireElement,
    setupTest,
    summary,
  };

export default catalogSupport;
