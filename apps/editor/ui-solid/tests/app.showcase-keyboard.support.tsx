/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-keyboard support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { useLocation } from "@solidjs/router";
import { configure, render, screen } from "./support/solid-testing-library";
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
import { vi } from "vitest";

configure({ asyncUtilTimeout: 5000 });

const {
    getAllNotes,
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
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  NOTE_WITH_BACK_ID = 100,
  FIRST_CARD_NODE_ID = 400,
  SUB_CARD_NODE_ID = 410,
  DEEP_CARD_NODE_ID = 411,
  SUB_NOTE_ID = 300,
  DEEP_NOTE_ID = 301,
  MANY_NOTES_FIRST_NODE_ID = 500,
  MANY_NOTES_FIRST_NOTE_ID = 600,
  MANY_NOTES_COUNT = 12,
  GRID_COLUMN_COUNT = 3,
  DEFAULT_CARD_HEIGHT = 100,
  CARD_WIDTH = 200,
  VIEWPORT_HEIGHT = 250,
  PAGE_DOWN_CARD_INDEX = 6,
  FRONT = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/front.jpg`,
      type: "front",
      variant: "thumbnail",
    });
    return returnValue;
  },
  NOTE_WITH_BACK = makeNote({
    denomination: "1 leu",
    id: NOTE_WITH_BACK_ID,
    images: [
      FRONT(NOTE_WITH_BACK_ID),
      makeImage({
        localPath: "/api/images/notes/100/back.jpg",
        type: "back",
        variant: "thumbnail",
      }),
    ],
    issue_date: "1917",
  }),
  note = function note(
    id: number,
    {
      denomination,
      issue_date,
    }: { readonly denomination: string; readonly issue_date: string },
  ): DomainTypes.Note {
    return makeNote({
      denomination,
      id,
      images: [FRONT(id)],
      issue_date,
      updated_at: `rev-${id}`,
    });
  },
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
    position = 1,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: 10,
      position,
    });
  },
  groupingNode = function groupingNode({
    id,
    name,
    children = [],
  }: {
    readonly id: number;
    readonly name: string;
    readonly children?: readonly DomainTypes.ShowcaseNode[];
  }): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name,
      node_type: "grouping",
      parent_node_id: 10,
      position: 2,
    });
  },
  categoryNode = function categoryNode({
    id,
    name,
    children = [],
    position = 1,
  }: {
    readonly id: number;
    readonly name: string;
    readonly children?: readonly DomainTypes.ShowcaseNode[];
    readonly position?: number;
  }): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: id,
      children,
      id,
      name,
      node_type: "category",
      position,
    });
  },
  deepGrouping = function deepGrouping(): DomainTypes.ShowcaseNode {
    const deepNote = note(DEEP_NOTE_ID, {
      denomination: "20 lei",
      issue_date: "1940",
    });

    return groupingNode({
      children: [noteNode(DEEP_CARD_NODE_ID, deepNote)],
      id: 30,
      name: "Deep",
    });
  },
  subGrouping = function subGrouping(): DomainTypes.ShowcaseNode {
    const subNote = note(SUB_NOTE_ID, {
      denomination: "10 lei",
      issue_date: "1930",
    });

    return groupingNode({
      children: [noteNode(SUB_CARD_NODE_ID, subNote), deepGrouping()],
      id: 20,
      name: "Sub",
    });
  },
  summerTree = function summerTree(): readonly DomainTypes.ShowcaseNode[] {
    return [
      categoryNode({
        children: [noteNode(FIRST_CARD_NODE_ID, NOTE_WITH_BACK), subGrouping()],
        id: 10,
        name: "Summer",
      }),
      categoryNode({ children: [], id: 11, name: "Vienna", position: 2 }),
    ];
  },
  manyNotes = function manyNotes(
    count: number,
  ): readonly DomainTypes.ShowcaseNode[] {
    return Array.from({ length: count }, (_, index) => {
      const returnValue = noteNode(
        MANY_NOTES_FIRST_NODE_ID + index,
        note(MANY_NOTES_FIRST_NOTE_ID + index, {
          denomination: "1 leu",
          issue_date: `1917 #${index + 1}`,
        }),
        index + 1,
      );
      return returnValue;
    });
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <span data-testid="search">{location.search}</span>;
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
  search = function search(): string {
    return screen.getByTestId("search").textContent;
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
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: summerTree(),
      showcase_id: 1,
    });
  },
  showcaseKeyboardSupport = {
    CARD_WIDTH,
    DEEP_CARD_NODE_ID,
    DEEP_NOTE_ID,
    DEFAULT_CARD_HEIGHT,
    FIRST_CARD_NODE_ID,
    GRID_COLUMN_COUNT,
    MANY_NOTES_COUNT,
    MANY_NOTES_FIRST_NODE_ID,
    MANY_NOTES_FIRST_NOTE_ID,
    NOTE_WITH_BACK,
    NOTE_WITH_BACK_ID,
    PAGE_DOWN_CARD_INDEX,
    SHOWCASE_ROUTES,
    SUB_CARD_NODE_ID,
    SUB_NOTE_ID,
    VIEWPORT_HEIGHT,
    categoryNode,
    getShowcaseTree,
    manyNotes,
    renderAt,
    search,
    setupTest,
  };

export default showcaseKeyboardSupport;
