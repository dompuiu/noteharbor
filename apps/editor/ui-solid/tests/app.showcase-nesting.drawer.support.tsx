/* oxlint-disable eslint/sort-imports -- The app showcase-nesting drawer support suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { screen, waitFor } from "./support/solid-testing-library";
import { expect, vi } from "vitest";
import apiModule from "../src/lib/api";
import nestingSupportModule from "./app.showcase-nesting.support";
import routesModule from "../src/lib/routes";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

const {
    DEEP_GROUP_NODE_ID,
    DEEP_NOTE_NODE_ID,
    DRAWER_HEIGHT,
    DRAWER_ROW_HEIGHT,
    DRAWER_WIDTH,
    GOLD_GROUP_NODE_ID,
    INTO_ROW_HEIGHT,
    INTO_ROW_WIDTH,
    NESTED_NOTE_NODE_ID,
    NOTE_B,
    NOTE_C,
    SPRING_HOLD_DELAY_MS,
    cellFor,
    drag,
    dragEvent,
    groupingNode,
    mockRect,
    noteNode,
    renderAt,
    requireElement,
    summerTree,
  } = nestingSupportModule,
  { getShowcaseTree, moveNode } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  dispatchDragEvent = function dispatchDragEvent(
    element: LockedElement,
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): void {
    act(() => {
      element.dispatchEvent(dragEvent(type, properties));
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
    dispatchDragEvent(row, "dragover", {
      clientX: 100,
      clientY: 10,
      dataTransfer,
    });
    dispatchDragEvent(row, "drop", { clientX: 100, clientY: 10, dataTransfer });
    return;
  },
  dropOnDrawerSurface = async function dropOnDrawerSurface(
    drawer: LockedHTMLElement,
    dataTransfer: TestDataTransfer,
  ): Promise<void> {
    await Promise.resolve();
    mockRect(drawer, DRAWER_WIDTH, DRAWER_HEIGHT);
    dispatchDragEvent(drawer, "dragover", {
      clientX: 100,
      clientY: 10,
      dataTransfer,
    });
    dispatchDragEvent(drawer, "drop", {
      clientX: 100,
      clientY: 10,
      dataTransfer,
    });
    return;
  },
  dragOverEmptyGroupingCell = function dragOverEmptyGroupingCell(
    dataTransfer: TestDataTransfer,
  ): void {
    const other = cellFor("Open grouping Empty");

    mockRect(other);
    dispatchDragEvent(other, "dragover", {
      clientX: 100,
      clientY: 50,
      dataTransfer,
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
    dispatchDragEvent(into, "dragover", {
      clientX: 20,
      clientY: 10,
      dataTransfer,
    });
    dispatchDragEvent(into, "drop", { clientX: 20, clientY: 10, dataTransfer });
    return;
  },
  showcaseNestingDrawerSupport = {
    dragCellOnto,
    dragOverEmptyGroupingCell,
    dropOnDrawerRow,
    dropOnDrawerSurface,
    dropOnSpringIntoRow,
    renderShowcaseWithGrouping,
    setupDeepGroupingTree,
    waitForMoveNodeCall,
    waitForSpringHold,
    waitForSpringHoldDrawer,
  };

export default showcaseNestingDrawerSupport;
