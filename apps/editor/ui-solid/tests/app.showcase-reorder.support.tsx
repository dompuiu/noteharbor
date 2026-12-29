/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-reorder support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { useLocation } from "@solidjs/router";
import act from "./support/solid-act";
import { render, screen, within } from "./support/solid-testing-library";
import { expect, vi } from "vitest";
import type DomainTypes from "../src/types/domain";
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

// A showcase is one editable canvas now: dragging a cell reorders it and
// Persists immediately. These tests observe the API call and the on-screen
// Order a drag leaves behind.
interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

const {
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    reorderNodes,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  CATEGORY_NODE_ID = 10,
  FIRST_NOTE_NODE_ID = 11,
  SECOND_NOTE_NODE_ID = 12,
  GROUPING_NODE_ID = 20,
  REORDERED_CHILD_IDS = [
    FIRST_NOTE_NODE_ID,
    SECOND_NOTE_NODE_ID,
    GROUPING_NODE_ID,
  ],
  REORDERABLE_CARD_COUNT = 3,
  MAX_TAB_STEPS = 20,
  NOTE_A = makeNote({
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
  }),
  NOTE_B = makeNote({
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
  }),
  requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (element === null || element === undefined) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  noteNode = function noteNode(
    id: number,
    note: DomainTypes.Note,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note,
      note_id: note.id,
      parent_node_id: CATEGORY_NODE_ID,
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
      parent_node_id: CATEGORY_NODE_ID,
    });
  },
  summerTree = function summerTree(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children: [
        groupingNode({ id: GROUPING_NODE_ID, name: "Sub" }),
        noteNode(FIRST_NOTE_NODE_ID, NOTE_A),
        noteNode(SECOND_NOTE_NODE_ID, NOTE_B),
      ],
      id: CATEGORY_NODE_ID,
      name: "Summer",
      node_type: "category",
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
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [summerTree()],
      showcase_id: 1,
    });
    vi.mocked(reorderNodes).mockResolvedValue({ nodes: [] });
  },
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
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeTestDataTransfer = function makeTestDataTransfer(): TestDataTransfer {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn<() => void>(),
      setDragImage: vi.fn<() => void>(),
    };
  },
  cellFor = function cellFor(label: string): Element {
    return requireElement(
      screen
        .getByRole("button", { name: label })
        .closest(".showcase-reorder-cell"),
    );
  },
  canvasOrder = function canvasOrder(): string[] {
    return within(requireElement(document.querySelector(".showcase-screen")))
      .getAllByRole("button")
      .map((card: LockedHTMLElement) => card.getAttribute("aria-label"))
      .filter((label: string | null): label is string => {
        const isReturnValue =
          label !== null &&
          ["Open grouping Sub", "2020 · 1", "1990 · 5"].includes(label);
        return isReturnValue;
      });
  },
  openSummer = async function openSummer(): Promise<void> {
    await screen.findByRole("button", { name: "Open grouping Sub" });
  },
  expectNextTabStep = async function expectNextTabStep(
    user: UserEvent,
    step: number,
  ): Promise<void> {
    if (step >= MAX_TAB_STEPS) {
      return;
    }
    await user.tab();

    const canvas = document.querySelector(".showcase-screen");
    if (canvas?.contains(document.activeElement) !== true) {
      return;
    }

    expect(document.activeElement?.className ?? "").not.toContain(
      "showcase-reorder-handle",
    );

    await expectNextTabStep(user, step + 1);
  },
  expectTabbingAvoidsDragHandle = async function expectTabbingAvoidsDragHandle(
    user: UserEvent,
  ): Promise<void> {
    const start = screen.getByRole("button", { name: "Actions for Sub" });
    act(() => {
      start.focus();
    });
    await expectNextTabStep(user, 0);
  },
  reorderSupport = {
    CATEGORY_NODE_ID,
    REORDERABLE_CARD_COUNT,
    REORDERED_CHILD_IDS,
    SHOWCASE_ROUTES,
    canvasOrder,
    cellFor,
    dragEvent,
    expectTabbingAvoidsDragHandle,
    makeTestDataTransfer,
    openSummer,
    renderAt,
    setupTest,
  };

export default reorderSupport;
