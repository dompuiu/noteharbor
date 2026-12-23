import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";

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
      moveNode: vi.fn(),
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

const { makeCollection, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { SHOWCASE_ROUTES } = routesModule,
  {
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    moveNode,
  } = apiModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = appModule,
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
  summerTree = function summerTree(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children: [
        groupingNode({ id: 20, name: "Empty" }),
        groupingNode({
          children: [
            noteNode(NESTED_NOTE_NODE_ID, NOTE_C, GOLD_GROUP_NODE_ID),
            groupingNode({ children: [], id: 31, name: "Deep" }),
          ],
          id: 21,
          name: "Gold",
        }),
        noteNode(NOTE_A_NODE_ID, NOTE_A),
        noteNode(NOTE_B_NODE_ID, NOTE_B),
      ],
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  setupTest = function setupTest(): void {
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
  ShowcaseProviders = function ShowcaseProviders({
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
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <ShowcaseProviders>
          <ShellContent />
        </ShowcaseProviders>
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
  renderShowcaseWithGrouping = async function renderShowcaseWithGrouping(
    groupingName: string,
  ): Promise<void> {
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", {
      name: `Open grouping ${groupingName}`,
    });
  },
  waitForSpringHold = async function waitForSpringHold(): Promise<void> {
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, SPRING_HOLD_DELAY_MS);
      });
    });
  },
  dragCellOnto = function dragCellOnto(targetLabel: string): {
    dataTransfer: TestDataTransfer;
    target: HTMLElement;
  } {
    const source = cellFor("2020 · 1"),
      target = cellFor(targetLabel);

    mockRect(target);

    {
      const dataTransfer = drag(source, target);

      return { dataTransfer, target };
    }
  },
  waitForMoveNodeCall = async function waitForMoveNodeCall(
    nodeId: number,
    parentId: number,
    position: number,
  ): Promise<void> {
    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(nodeId, parentId, position);
    });
  },
  waitForSpringHoldDrawer =
    async function waitForSpringHoldDrawer(): Promise<HTMLElement> {
      const meter = requireElement(
        document.querySelector(".showcase-spring-meter"),
      );

      expect(meter).not.toBeNull();
      // The hold fills under the picture, inside the grouping's photo well.
      expect(meter.closest(".showcase-grouping-well")).not.toBeNull();
      expect(document.querySelector(".showcase-spring-hold")).toHaveTextContent(
        /hold to open/i,
      );

      await waitForSpringHold();

      return requireElement(
        document.querySelector<HTMLElement>(".showcase-spring-drawer"),
      );
    },
  dropOnDrawerRow = async function dropOnDrawerRow(
    drawer: LockedHTMLElement,
    dataTransfer: TestDataTransfer,
  ): Promise<void> {
    await Promise.resolve();
    const row = requireElement(drawer.querySelector(".showcase-spring-row"));

    mockRect(row, DRAWER_WIDTH, DRAWER_ROW_HEIGHT);

    act(() => {
      row.dispatchEvent(
        dragEvent("dragover", { clientX: 100, clientY: 10, dataTransfer }),
      );
    });
    act(() => {
      row.dispatchEvent(
        dragEvent("drop", { clientX: 100, clientY: 10, dataTransfer }),
      );
    });
    return;
  },
  dropOnDrawerSurface = async function dropOnDrawerSurface(
    drawer: LockedHTMLElement,
    dataTransfer: TestDataTransfer,
  ): Promise<void> {
    await Promise.resolve();
    mockRect(drawer, DRAWER_WIDTH, DRAWER_HEIGHT);

    act(() => {
      drawer.dispatchEvent(
        dragEvent("dragover", { clientX: 100, clientY: 10, dataTransfer }),
      );
    });
    act(() => {
      drawer.dispatchEvent(
        dragEvent("drop", { clientX: 100, clientY: 10, dataTransfer }),
      );
    });
    return;
  },
  dragOverEmptyGroupingCell = function dragOverEmptyGroupingCell(
    dataTransfer: TestDataTransfer,
  ): void {
    const other = cellFor("Open grouping Empty");

    mockRect(other);

    act(() => {
      other.dispatchEvent(
        dragEvent("dragover", { clientX: 100, clientY: 50, dataTransfer }),
      );
    });
  },
  setupDeepGroupingTree = function setupDeepGroupingTree(): void {
    const tree = summerTree(),
      gold = requireElement(
        tree.children.find((node) => node.id === GOLD_GROUP_NODE_ID),
      );

    Reflect.set(gold, "children", [
      noteNode(NESTED_NOTE_NODE_ID, NOTE_C, GOLD_GROUP_NODE_ID),
      groupingNode({
        children: [noteNode(DEEP_NOTE_NODE_ID, NOTE_B, DEEP_GROUP_NODE_ID)],
        id: 31,
        name: "Deep",
      }),
    ]);
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [tree],
      showcase_id: 1,
    });
  },
  dropOnSpringIntoRow = async function dropOnSpringIntoRow(
    drawer: LockedHTMLElement,
    dataTransfer: TestDataTransfer,
  ): Promise<void> {
    await Promise.resolve();
    const into = requireElement(drawer.querySelector(".showcase-spring-into"));

    expect(into).not.toBeNull();

    mockRect(into, INTO_ROW_WIDTH, INTO_ROW_HEIGHT);

    act(() => {
      into.dispatchEvent(
        dragEvent("dragover", { clientX: 20, clientY: 10, dataTransfer }),
      );
    });
    act(() => {
      into.dispatchEvent(
        dragEvent("drop", { clientX: 20, clientY: 10, dataTransfer }),
      );
    });
    return;
  },
  clickActionsMenu = async function clickActionsMenu(
    user: UserEvent,
    rowName: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${rowName}` }),
    );
  },
  openMoveIntoDialog = async function openMoveIntoDialog(
    user: UserEvent,
    rowName: string,
  ): Promise<HTMLElement> {
    await clickActionsMenu(user, rowName);
    await user.click(screen.getByRole("menuitem", { name: "Move into…" }));
    return screen.getByRole("dialog");
  },
  moveOption = function moveOption(
    dialog: LockedHTMLElement,
    name: string,
  ): HTMLElement {
    return requireElement(
      within(domTypeGuards.requireHTMLElement(dialog))
        .getAllByRole("radio")
        .find(
          (radio: LockedHTMLElement) =>
            radio.closest("label")?.textContent.includes(name) ?? false,
        ),
    );
  },
  dragNestedNoteToAncestorRail = function dragNestedNoteToAncestorRail(): {
    dataTransfer: TestDataTransfer;
    rail: HTMLElement;
  } {
    const source = cellFor("1910 · 10"),
      dataTransfer = drag(source, source),
      rail = requireElement(
        document.querySelector<HTMLElement>(".showcase-drag-levels"),
      );

    expect(rail).not.toBeNull();
    expect(within(rail).getByText("Summer")).toBeInTheDocument();

    return { dataTransfer, rail };
  },
  dropOnAncestorLevelChip = function dropOnAncestorLevelChip(
    rail: LockedHTMLElement,
    dataTransfer: TestDataTransfer,
  ): void {
    const chip = requireElement(
      [...rail.querySelectorAll<HTMLElement>(".showcase-drag-level")].find(
        (button: LockedHTMLElement) => button.textContent === "Summer",
      ),
    );

    mockRect(chip, LEVEL_CHIP_WIDTH, LEVEL_CHIP_HEIGHT);

    act(() => {
      chip.dispatchEvent(
        dragEvent("dragover", { clientX: 60, clientY: 12, dataTransfer }),
      );
    });
    act(() => {
      chip.dispatchEvent(
        dragEvent("drop", { clientX: 60, clientY: 12, dataTransfer }),
      );
    });
  },
  registerMenuNestingTests = function registerMenuNestingTests(): void {
    test("the item menu moves a card into another grouping", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");

        {
          const dialog = await openMoveIntoDialog(user, "1 2020");

          expect(
            within(dialog).getByText(/Move “1 2020” into/),
          ).toBeInTheDocument();

          await user.click(moveOption(dialog, "Gold"));
          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );

          await waitForMoveNodeCall(NOTE_A_NODE_ID, GOLD_GROUP_NODE_ID, 2);
          await waitFor(() => {
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
          });
        }
      });
    });

    test("the move dialog defaults to the current level", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");

        {
          const dialog = await openMoveIntoDialog(user, "1 2020");

          expect(
            requireElement(
              within(dialog)
                .getByRole("radio", { checked: true })
                .closest("label"),
            ).textContent,
          ).toContain("Summer");

          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );

          await waitForMoveNodeCall(
            NOTE_A_NODE_ID,
            CATEGORY_NODE_ID,
            MOVE_WITHIN_CATEGORY_POSITION,
          );
        }
      });
    });

    test("the success toast offers Undo for the previous position", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Empty");

        const { dataTransfer, target } = dragCellOnto("Open grouping Empty");

        drop(target, dataTransfer);
        await waitForMoveNodeCall(NOTE_A_NODE_ID, EMPTY_GROUP_NODE_ID, 0);

        await userEvent
          .setup()
          .click(await screen.findByRole("button", { name: "Undo" }));

        await waitFor(() => {
          expect(moveNode).toHaveBeenLastCalledWith(
            NOTE_A_NODE_ID,
            CATEGORY_NODE_ID,
            2,
          );
        });
      });
    });

    test("the ancestor rail moves a nested note out to its category", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");

        await user.click(
          screen.getByRole("button", { name: "Open grouping Gold" }),
        );
        await screen.findByRole("button", { name: "1910 · 10" });

        {
          const { dataTransfer, rail } = dragNestedNoteToAncestorRail();

          dropOnAncestorLevelChip(rail, dataTransfer);
          await waitForMoveNodeCall(
            NESTED_NOTE_NODE_ID,
            CATEGORY_NODE_ID,
            MOVE_TO_CATEGORY_POSITION,
          );
        }
      });
    });

    test("a grouping's move dialog enables ancestors and refuses its own subtree", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");

        {
          const dialog = await openMoveIntoDialog(user, "Gold");

          expect(moveOption(dialog, "Summer")).not.toBeDisabled();
          expect(moveOption(dialog, "Gold")).toBeDisabled();
          expect(moveOption(dialog, "Deep")).toBeDisabled();

          await user.click(moveOption(dialog, "Summer"));
          await user.click(
            within(dialog).getByRole("button", { name: "Move" }),
          );

          await waitForMoveNodeCall(
            GOLD_GROUP_NODE_ID,
            CATEGORY_NODE_ID,
            MOVE_WITHIN_CATEGORY_POSITION,
          );
        }
      });
    });

    test("a failed move restores the card and reports the error", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(moveNode).mockRejectedValueOnce(
          new Error("Parent node not found."),
        );

        await renderShowcaseWithGrouping("Empty");

        const { dataTransfer, target } = dragCellOnto("Open grouping Empty");

        drop(target, dataTransfer);

        await waitFor(() => {
          expect(
            screen.getAllByText("Parent node not found.").length,
          ).toBeGreaterThan(0);
        });

        expect(
          screen.getByRole("button", { name: "2020 · 1" }),
        ).toBeInTheDocument();
      });
    });
  };

describe("showcase nesting", () => {
  describe("dragging into a grouping", () => {
    test("dropping a note on a grouping's middle moves it inside", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Empty");

        const { dataTransfer, target } = dragCellOnto("Open grouping Empty");

        drop(target, dataTransfer);
        await waitForMoveNodeCall(NOTE_A_NODE_ID, EMPTY_GROUP_NODE_ID, 0);

        {
          const emptyCell = cellFor("Open grouping Empty");

          expect(within(emptyCell).getByText(/1 note/i)).toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: "2020 · 1" }),
          ).not.toBeInTheDocument();
        }
      });
    });

    test("holding a grouping's middle opens its children as precise drop rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Gold");

        const { dataTransfer } = dragCellOnto("Open grouping Gold"),
          drawer = await waitForSpringHoldDrawer();

        expect(drawer).not.toBeNull();
        expect(within(drawer).getByText(/Inside/)).toBeInTheDocument();

        await dropOnDrawerRow(drawer, dataTransfer);
        await waitForMoveNodeCall(NOTE_A_NODE_ID, GOLD_GROUP_NODE_ID, 0);
      });
    });

    test("the open spring drawer survives the pointer crossing its card's edge", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Gold");

        const { dataTransfer, target } = dragCellOnto("Open grouping Gold");

        await waitForSpringHold();

        {
          const drawer = requireElement(
            document.querySelector<HTMLElement>(".showcase-spring-drawer"),
          );

          expect(drawer).not.toBeNull();

          // The card ends above its drawer and a gap separates them; the browser
          // Fires a leave on the cell there, which must not unmount the rows.
          act(() => {
            target.dispatchEvent(
              dragEvent("dragleave", {
                dataTransfer,
                relatedTarget: document.body,
              }),
            );
          });

          expect(
            document.querySelector(".showcase-spring-drawer"),
          ).not.toBeNull();

          // The drawer's own surface (its title and padding) is a drop target too:
          // Releasing there appends to the grouping rather than doing nothing.
          await dropOnDrawerSurface(drawer, dataTransfer);
          await waitForMoveNodeCall(NOTE_A_NODE_ID, GOLD_GROUP_NODE_ID, 2);
        }
      });
    });

    test("the open drawer survives a pass over another container's middle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Gold");

        const { dataTransfer } = dragCellOnto("Open grouping Gold");

        await waitForSpringHold();

        expect(
          document.querySelector(".showcase-spring-drawer"),
        ).toHaveAttribute("data-showcase-spring", "21");

        dragOverEmptyGroupingCell(dataTransfer);

        // The new spring is still filling; the rows already open must not unmount
        // Until the 450 ms swap.
        expect(
          document.querySelector(".showcase-spring-drawer"),
        ).toHaveAttribute("data-showcase-spring", "21");
      });
    });

    test("escape closes the open drawer before it ends the drag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Gold");

        dragCellOnto("Open grouping Gold");
        await waitForSpringHold();

        expect(
          document.querySelector(".showcase-spring-drawer"),
        ).not.toBeNull();

        act(() => {
          dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        });

        expect(document.querySelector(".showcase-spring-drawer")).toBeNull();
        expect(document.querySelector(".showcase-drag-outcome")).not.toBeNull();
      });
    });
  });

  test("a nested grouping's Into row appends to the end of that grouping", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      setupDeepGroupingTree();

      await renderShowcaseWithGrouping("Gold");

      const { dataTransfer } = dragCellOnto("Open grouping Gold");

      await waitForSpringHold();

      {
        const drawer = requireElement(
          document.querySelector<HTMLElement>(".showcase-spring-drawer"),
        );

        expect(drawer).not.toBeNull();

        await dropOnSpringIntoRow(drawer, dataTransfer);
        await waitForMoveNodeCall(NOTE_A_NODE_ID, DEEP_GROUP_NODE_ID, 1);
      }
    });
  });

  test("the menu moves an item out of its grouping in one level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Gold" });
      await user.click(
        screen.getByRole("button", { name: "Open grouping Gold" }),
      );

      await user.click(
        await screen.findByRole("button", { name: "Actions for 10 1910" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Move out one level" }),
      );

      await waitFor(() => {
        expect(moveNode).toHaveBeenCalledWith(
          NESTED_NOTE_NODE_ID,
          CATEGORY_NODE_ID,
          MOVE_TO_CATEGORY_POSITION,
        );
      });
    });
  });

  test("a card already on its level has no Move out action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Gold" });

      await user.click(
        screen.getByRole("button", { name: "Actions for 1 2020" }),
      );

      expect(
        screen.queryByRole("menuitem", { name: "Move out one level" }),
      ).not.toBeInTheDocument();
    });
  });

  registerMenuNestingTests();
});
