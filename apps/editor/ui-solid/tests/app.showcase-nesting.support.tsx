/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-nesting support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { useLocation } from "@solidjs/router";
import act from "./support/solid-act";
import { render, screen } from "./support/solid-testing-library";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import showcaseAppModule from "./support/showcase-app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import showcasesModule from "../src/lib/showcases";
import { vi } from "vitest";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

const { makeCollection, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  {
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    moveNode,
  } = apiModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  CATEGORY_NODE_ID = 10,
  NOTE_A_NODE_ID = 11,
  NOTE_B_NODE_ID = 12,
  DEEP_NOTE_NODE_ID = 13,
  EMPTY_GROUP_NODE_ID = 20,
  GOLD_GROUP_NODE_ID = 21,
  NESTED_NOTE_NODE_ID = 30,
  DEEP_GROUP_NODE_ID = 31,
  MOVE_TO_CATEGORY_POSITION = 4,
  MOVE_WITHIN_CATEGORY_POSITION = 3,
  DEFAULT_RECT_WIDTH = 200,
  DEFAULT_RECT_HEIGHT = 100,
  DRAWER_WIDTH = 240,
  DRAWER_ROW_HEIGHT = 30,
  DRAWER_HEIGHT = 120,
  INTO_ROW_WIDTH = 40,
  INTO_ROW_HEIGHT = 20,
  LEVEL_CHIP_WIDTH = 120,
  LEVEL_CHIP_HEIGHT = 24,
  DEFAULT_CLIENT_X = 100,
  DEFAULT_CLIENT_Y = 50,
  SPRING_HOLD_DELAY_MS = 520,
  NOTE_A = makeNote({ denomination: "1", id: 100, issue_date: "2020" }),
  NOTE_B = makeNote({ denomination: "5", id: 200, issue_date: "1990" }),
  NOTE_C = makeNote({ denomination: "10", id: 300, issue_date: "1910" }),
  requireElement = function requireElement<E>(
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
    parent = CATEGORY_NODE_ID,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note,
      note_id: note.id,
      parent_node_id: parent,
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
    });
  },
  goldGrouping = function goldGrouping(): DomainTypes.ShowcaseNode {
    return groupingNode({
      children: [
        noteNode(NESTED_NOTE_NODE_ID, NOTE_C, GOLD_GROUP_NODE_ID),
        groupingNode({ children: [], id: 31, name: "Deep" }),
      ],
      id: 21,
      name: "Gold",
    });
  },
  summerTree = function summerTree(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children: [
        groupingNode({ id: 20, name: "Empty" }),
        goldGrouping(),
        noteNode(NOTE_A_NODE_ID, NOTE_A),
        noteNode(NOTE_B_NODE_ID, NOTE_B),
      ],
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    vi.useRealTimers();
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
    vi.mocked(moveNode).mockResolvedValue({ node: makeShowcaseNode() });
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
  cellFor = function cellFor(label: string): HTMLElement {
    return requireElement(
      screen
        .getByRole("button", { name: label })
        .closest<HTMLElement>(".showcase-reorder-cell"),
    );
  },
  mockRect = function mockRect(
    element: LockedElement,
    width = DEFAULT_RECT_WIDTH,
    height = DEFAULT_RECT_HEIGHT,
  ): void {
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      bottom: height,
      height,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    });
  },
  drag = function drag(
    source: LockedElement,
    target: LockedElement,
  ): TestDataTransfer {
    const dataTransfer = makeTestDataTransfer();
    act(() => {
      source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      target.dispatchEvent(
        dragEvent("dragover", {
          clientX: DEFAULT_CLIENT_X,
          clientY: DEFAULT_CLIENT_Y,
          dataTransfer,
        }),
      );
    });

    return dataTransfer;
  },
  drop = function drop(
    target: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    act(() => {
      target.dispatchEvent(
        dragEvent("drop", {
          clientX: DEFAULT_CLIENT_X,
          clientY: DEFAULT_CLIENT_Y,
          dataTransfer,
        }),
      );
    });
  },
  showcaseNestingSupport = {
    CATEGORY_NODE_ID,
    DEEP_GROUP_NODE_ID,
    DEEP_NOTE_NODE_ID,
    DEFAULT_CLIENT_X,
    DEFAULT_CLIENT_Y,
    DEFAULT_RECT_HEIGHT,
    DEFAULT_RECT_WIDTH,
    DRAWER_HEIGHT,
    DRAWER_ROW_HEIGHT,
    DRAWER_WIDTH,
    EMPTY_GROUP_NODE_ID,
    GOLD_GROUP_NODE_ID,
    INTO_ROW_HEIGHT,
    INTO_ROW_WIDTH,
    LEVEL_CHIP_HEIGHT,
    LEVEL_CHIP_WIDTH,
    LocationProbe,
    MOVE_TO_CATEGORY_POSITION,
    MOVE_WITHIN_CATEGORY_POSITION,
    NESTED_NOTE_NODE_ID,
    NOTE_A,
    NOTE_A_NODE_ID,
    NOTE_B,
    NOTE_B_NODE_ID,
    NOTE_C,
    SPRING_HOLD_DELAY_MS,
    cellFor,
    drag,
    dragEvent,
    drop,
    groupingNode,
    makeTestDataTransfer,
    mockRect,
    noteNode,
    renderAt,
    requireElement,
    setupTest,
    summerTree,
  };

export default showcaseNestingSupport;
