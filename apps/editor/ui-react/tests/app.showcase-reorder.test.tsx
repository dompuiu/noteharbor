import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";
import userEvent from "@testing-library/user-event";

// A showcase is one editable canvas now: dragging a cell reorders it and
// Persists immediately. These tests observe the API call and the on-screen
// Order a drag leaves behind.
interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      createCatalogEntry: vi.fn(),
      createCategory: vi.fn(),
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      createShowcaseNode: vi.fn(),
      deleteCategory: vi.fn(),
      deleteCollection: vi.fn(),
      deleteNode: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      replaceCatalogEntryWithNote: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../src/components/notes-table", (): { default: () => JSX.Element } => {
  const returnValue = {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  };
  return returnValue;
});

vi.mock(
  "../src/components/collection-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Collection screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/import-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Import and export screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/note-edit-form",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Note editor screen</div>,
    };
    return returnValue;
  },
);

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
  { ShellContent } = appModule,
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
  setupTest = function setupTest(): void {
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
  ShowcaseRoot = function ShowcaseRoot(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <ShowcaseRoot />
      </MemoryRouter>,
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
      .filter((label): label is string => {
        const isReturnValue =
          label != undefined &&
          ["Open grouping Sub", "2020 · 1", "1990 · 5"].includes(label);
        return isReturnValue;
      });
  },
  openSummer = async function openSummer(): Promise<void> {
    await screen.findByRole("button", { name: "Open grouping Sub" });
  },
  expectTabbingAvoidsDragHandle = async function expectTabbingAvoidsDragHandle(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const start = screen.getByRole("button", { name: "Actions for Sub" }),
      canvas = document.querySelector(".showcase-screen");
    act(() => {
      start.focus();
    });

    for (let step = 0; step < MAX_TAB_STEPS; step += 1) {
      await user.tab();

      if (canvas?.contains(document.activeElement) !== true) {
        break;
      }

      expect(document.activeElement?.className ?? "").not.toContain(
        "showcase-reorder-handle",
      );
    }
  };

describe("showcase child reordering", () => {
  test("every card sits in a draggable cell with an actions menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();

      const cells = document.querySelectorAll(
        ".showcase-screen .showcase-reorder-cell",
      );

      expect(cells).toHaveLength(REORDERABLE_CARD_COUNT);

      for (const cell of cells) {
        expect(cell).toHaveAttribute("draggable", "true");
      }

      expect(
        screen.getByRole("button", { name: "Actions for Sub" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Actions for 1 2020" }),
      ).toBeInTheDocument();
    });
  });

  test("tabbing through the canvas never lands on the drag grip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();
      await expectTabbingAvoidsDragHandle(user);
    });
  });

  test("dragging a grouping past its notes persists the order immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();

      const source = cellFor("Open grouping Sub"),
        target = cellFor("1990 · 5"),
        dataTransfer = makeTestDataTransfer();

      act(() => {
        source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("dragover", { clientX: 5, clientY: 0, dataTransfer }),
        );
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("drop", { clientX: 5, clientY: 0, dataTransfer }),
        );
      });

      await waitFor(() => {
        expect(reorderNodes).toHaveBeenCalledWith(
          1,
          CATEGORY_NODE_ID,
          REORDERED_CHILD_IDS,
        );
      });

      expect(canvasOrder()).toStrictEqual([
        "2020 · 1",
        "1990 · 5",
        "Open grouping Sub",
      ]);
    });
  });

  test("a drag that lands a card back where it started persists nothing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSummer();

      const source = cellFor("Open grouping Sub"),
        target = cellFor("2020 · 1"),
        dataTransfer = makeTestDataTransfer();

      act(() => {
        source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("dragover", { clientX: -5, clientY: 0, dataTransfer }),
        );
      });
      act(() => {
        target.dispatchEvent(
          dragEvent("drop", { clientX: -5, clientY: 0, dataTransfer }),
        );
      });

      expect(reorderNodes).not.toHaveBeenCalled();
      expect(canvasOrder()).toStrictEqual([
        "Open grouping Sub",
        "2020 · 1",
        "1990 · 5",
      ]);
    });
  });
});
