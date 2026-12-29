/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports -- The app showcase-presentation support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { useLocation } from "@solidjs/router";
import { render, screen } from "./support/solid-testing-library";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import showcaseAppModule from "./support/showcase-app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import routesModule from "../src/lib/routes";
import showcasesModule from "../src/lib/showcases";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

var {
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = shellModule,
  { renderShowcaseBrowserRoute, renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule;

interface NoteOptions {
  readonly denomination: string;
  readonly issue_date: string;
  readonly images?: readonly DomainTypes.ImageRecord[];
}

interface GroupingNodeOptions {
  readonly id: number;
  readonly name: string;
  readonly children?: readonly DomainTypes.ShowcaseNode[];
  readonly position?: number;
}

interface CategoryNodeOptions {
  readonly id: number;
  readonly name: string;
  readonly children?: readonly DomainTypes.ShowcaseNode[];
  readonly position?: number;
}

const required = function required<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("Expected element to be present");
    }
    return value;
  },
  ShowcaseShell = function ShowcaseShell(
    children: () => ReadonlyContent,
  ): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent>{children()}</ShellContent>
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <>
        <span data-testid="pathname">{location.pathname}</span>
        <span data-testid="search">{location.search}</span>
        <span data-testid="hash">{location.hash}</span>
      </>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return renderShowcaseRoute(path, ShowcaseShell, LocationProbe);
  },
  renderBrowserAt = function renderBrowserAt(): ReturnType<typeof render> {
    return renderShowcaseBrowserRoute(ShowcaseShell, LocationProbe);
  },
  currentSearch = function currentSearch(): string {
    return screen.getByTestId("search").textContent;
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("hash").textContent;
  },
  NOTE_WITH_BACK_ID = 100,
  NOTE_FRONT_ONLY_ID = 200,
  SUB_NOTE_ID = 300,
  NOTE_WITH_BACK_NODE_ID = 400,
  SUB_NOTE_NODE_ID = 410,
  FRONT_ONLY_NODE_ID = 420,
  FRONT = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/front.jpg`,
      type: "front",
      variant: "thumbnail",
    });
    return returnValue;
  },
  BACK = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/back.jpg`,
      type: "back",
      variant: "thumbnail",
    });
    return returnValue;
  },
  note = function note(
    id: number,
    { denomination, issue_date, images }: NoteOptions,
  ): DomainTypes.Note {
    return makeNote({
      collection_id: 1,
      denomination,
      id,
      images: images ?? [FRONT(id)],
      issue_date,
      updated_at: `rev-${id}`,
    });
  },
  NOTE_WITH_BACK = note(NOTE_WITH_BACK_ID, {
    denomination: "1 leu",
    images: [FRONT(NOTE_WITH_BACK_ID), BACK(NOTE_WITH_BACK_ID)],
    issue_date: "1917",
  }),
  NOTE_FRONT_ONLY = note(NOTE_FRONT_ONLY_ID, {
    denomination: "5 lei",
    issue_date: "1920",
  }),
  SUB_NOTE = note(SUB_NOTE_ID, {
    denomination: "10 lei",
    issue_date: "1930",
  }),
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: undefined,
      children: [],
      cover_note: undefined,
      cover_note_id: undefined,
      id,
      name: undefined,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: undefined,
      position: 1,
    });
  },
  groupingNode = function groupingNode({
    id,
    name,
    children = [],
    position = 1,
  }: GroupingNodeOptions): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: undefined,
      children,
      cover_note: undefined,
      cover_note_id: undefined,
      id,
      name,
      node_type: "grouping",
      note: undefined,
      note_id: undefined,
      parent_node_id: 10,
      position,
    });
  },
  categoryNode = function categoryNode({
    id,
    name,
    children = [],
    position = 1,
  }: CategoryNodeOptions): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: id,
      children,
      cover_note: undefined,
      cover_note_id: undefined,
      id,
      name,
      node_type: "category",
      note: undefined,
      note_id: undefined,
      parent_node_id: undefined,
      position,
    });
  },
  subGrouping = function subGrouping(): DomainTypes.ShowcaseNode {
    return groupingNode({
      children: [noteNode(SUB_NOTE_NODE_ID, SUB_NOTE)],
      id: 20,
      name: "Sub",
      position: 2,
    });
  },
  presentationTree =
    function presentationTree(): readonly DomainTypes.ShowcaseNode[] {
      return [
        categoryNode({
          children: [
            noteNode(NOTE_WITH_BACK_NODE_ID, NOTE_WITH_BACK),
            subGrouping(),
          ],
          id: 10,
          name: "Summer",
        }),
        categoryNode({
          children: [],
          id: 11,
          name: "Vienna",
          position: 2,
        }),
      ];
    },
  openSub = async function openSub(): Promise<void> {
    await userEvent.click(
      await screen.findByRole("button", { name: "Open grouping Sub" }),
    );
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
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: presentationTree(),
      showcase_id: 1,
    });
  },
  openWithNote = async function openWithNote(): Promise<HTMLElement> {
    renderAt(SHOWCASE_ROUTES.showcase(1));

    return screen.findByRole("button", { name: "1917 · 1 leu" });
  },
  currentPath = function currentPath(): string {
    return screen.getByTestId("pathname").textContent;
  },
  presentationSupport = {
    BACK,
    FRONT,
    FRONT_ONLY_NODE_ID,
    LocationProbe,
    NOTE_FRONT_ONLY,
    NOTE_FRONT_ONLY_ID,
    NOTE_WITH_BACK,
    NOTE_WITH_BACK_ID,
    NOTE_WITH_BACK_NODE_ID,
    SUB_NOTE,
    SUB_NOTE_ID,
    SUB_NOTE_NODE_ID,
    categoryNode,
    currentHash,
    currentPath,
    currentSearch,
    groupingNode,
    note,
    noteNode,
    openSub,
    openWithNote,
    presentationTree,
    renderAt,
    renderBrowserAt,
    required,
    setupTest,
  };

export default presentationSupport;
