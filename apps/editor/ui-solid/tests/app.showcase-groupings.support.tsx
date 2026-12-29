/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-groupings support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { useLocation } from "@solidjs/router";
import { expect, vi } from "vitest";
import { render, screen, within } from "./support/solid-testing-library";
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

interface GroupingNodeOptions {
  readonly id: number;
  readonly name: string;
  readonly children?: readonly DomainTypes.ShowcaseNode[];
  readonly coverNote?: DomainTypes.Note;
}

interface SummerTreeOptions {
  readonly coverNote?: DomainTypes.Note;
}

const {
    createShowcaseNode,
    deleteNode,
    duplicateNode,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    updateNode,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  TOP_NOTE_NODE_ID = 11,
  DEEP_NOTE_NODE_ID = 12,
  SUB_GROUPING_NODE_ID = 20,
  PROOFS_GROUPING_NODE_ID = 41,
  DERIVED_NOTE = makeNote({
    denomination: "1",
    id: 100,
    images: [
      makeImage({
        localPath: "/api/images/notes/100/front-thumbnail.jpg",
        type: "front",
        variant: "thumbnail",
      }),
    ],
    issue_date: "2020",
    updated_at: "2024-05-01",
  }),
  MANUAL_NOTE = makeNote({
    denomination: "5",
    id: 200,
    images: [
      makeImage({
        localPath: "/api/images/notes/200/front-thumbnail.jpg",
        type: "front",
        variant: "thumbnail",
      }),
    ],
    issue_date: "1990",
    updated_at: "2024-06-01",
  }),
  requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  noteNode = function noteNode(id: number): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: DERIVED_NOTE,
      note_id: DERIVED_NOTE.id,
    });
  },
  groupingNode = function groupingNode({
    id,
    name,
    children = [],
    coverNote,
  }: GroupingNodeOptions): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      cover_note: coverNote,
      cover_note_id: coverNote?.id,
      id,
      name,
      node_type: "grouping",
      parent_node_id: 10,
    });
  },
  deepGrouping = function deepGrouping(): DomainTypes.ShowcaseNode {
    return groupingNode({
      children: [noteNode(DEEP_NOTE_NODE_ID)],
      id: 30,
      name: "Deep",
    });
  },
  // A category placement "Summer" holding a "Sub" grouping. The grouping has a
  // Note member (which fixes its derived cover) and a deeper "Deep" grouping
  // That also holds a note so drill navigation can reach it in view mode (empty
  // Groupings stay hidden there).
  summerTree = function summerTree({
    coverNote,
  }: SummerTreeOptions = {}): DomainTypes.ShowcaseNode {
    const sub = groupingNode({
      children: [noteNode(TOP_NOTE_NODE_ID), deepGrouping()],
      coverNote,
      id: 20,
      name: "Sub",
    });

    return makeShowcaseNode({
      category_id: 1,
      children: [sub],
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <>
        <output data-testid="pathname">{location.pathname}</output>
        <output data-testid="search">{location.search}</output>
      </>
    );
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
  currentSearch = function currentSearch(): string {
    return screen.getByTestId("search").textContent;
  },
  groupingCard = function groupingCard(name: string): HTMLElement {
    return screen.getByRole("button", { name: `Open grouping ${name}` });
  },
  // A category placement "Winter" holding a "Proofs" grouping with a nested
  // Grouping, so the destination picker has three path-labelled choices.
  winterTree = function winterTree(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 2,
      children: [
        groupingNode({
          children: [groupingNode({ id: 42, name: "Nested" })],
          id: 41,
          name: "Proofs",
        }),
      ],
      id: 40,
      name: "Winter",
      node_type: "category",
    });
  },
  twoShowcases = function twoShowcases(): {
    showcases: DomainTypes.Showcase[];
  } {
    return {
      showcases: [
        makeShowcase({
          category_ids: [1],
          entry_count: 3,
          id: 1,
          name: "My showcase",
        }),
        makeShowcase({
          category_ids: [2],
          entry_count: 1,
          id: 2,
          name: "Target",
        }),
      ],
    };
  },
  mockGroupingTreeState = function mockGroupingTreeState(): void {
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [summerTree()],
      showcase_id: 1,
    });
    vi.mocked(deleteNode).mockResolvedValue({
      node: makeShowcaseNode({ id: 20 }),
    });
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    vi.mocked(duplicateNode).mockReset();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    mockGroupingTreeState();
  },
  renderShowcaseAtOne = function renderShowcaseAtOne(): void {
    renderAt(SHOWCASE_ROUTES.showcase(1));
  },
  openSubAndExpectDrilledLevel =
    async function openSubAndExpectDrilledLevel(): Promise<HTMLElement> {
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      await expect(
        screen.findByRole("button", { name: "Open grouping Deep" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Open grouping Sub" }),
      ).not.toBeInTheDocument();

      return screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
    },
  renderAndDrillIntoSub =
    async function renderAndDrillIntoSub(): Promise<HTMLElement> {
      renderShowcaseAtOne();

      const breadcrumb = await openSubAndExpectDrilledLevel();

      expect(within(breadcrumb).getByText("My showcase")).toBeInTheDocument();
      expect(within(breadcrumb).getByText("Summer")).toBeInTheDocument();
      expect(within(breadcrumb).getByText("Sub")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Up" }),
      ).not.toBeInTheDocument();

      return breadcrumb;
    },
  showcaseGroupingsSupportModule = {
    DEEP_NOTE_NODE_ID,
    DERIVED_NOTE,
    MANUAL_NOTE,
    PROOFS_GROUPING_NODE_ID,
    SHOWCASE_ROUTES,
    SUB_GROUPING_NODE_ID,
    TOP_NOTE_NODE_ID,
    createShowcaseNode,
    currentSearch,
    deleteNode,
    duplicateNode,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    groupingCard,
    groupingNode,
    noteNode,
    openSubAndExpectDrilledLevel,
    renderAndDrillIntoSub,
    renderAt,
    renderShowcaseAtOne,
    requireElement,
    setupTest,
    summerTree,
    twoShowcases,
    updateNode,
    winterTree,
  };

export default showcaseGroupingsSupportModule;
