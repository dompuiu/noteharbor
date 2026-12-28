import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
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
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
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
  ShowcaseTestApp = function ShowcaseTestApp(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <LocationProbe />
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <ShowcaseTestApp />
      </MemoryRouter>,
    );
  },
  openShowcase = async function openShowcase(
    tree: readonly DomainTypes.ShowcaseNode[] = catalogTree(),
    hash = "",
  ): Promise<ReturnType<typeof render>> {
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
