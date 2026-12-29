/* oxlint-disable eslint/sort-imports -- The app showcase-reorder scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { screen, waitFor } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import { expect } from "vitest";
import reorderSupport from "./app.showcase-reorder.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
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
  } = reorderSupport,
  { reorderNodes } = apiModule,
  DRAG_LEFT_CLIENT_X = -5,
  DRAG_RIGHT_CLIENT_X = 5,
  performDrag = function performDrag(
    source: LockedElement,
    target: LockedElement,
    clientX: number,
  ): void {
    const dataTransfer = makeTestDataTransfer();
    act(() => {
      source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      target.dispatchEvent(
        dragEvent("dragover", { clientX, clientY: 0, dataTransfer }),
      );
    });
    act(() => {
      target.dispatchEvent(
        dragEvent("drop", { clientX, clientY: 0, dataTransfer }),
      );
    });
  },
  expectReorderCells = function expectReorderCells(): void {
    const cells = document.querySelectorAll(
      ".showcase-screen .showcase-reorder-cell",
    );

    expect(cells).toHaveLength(REORDERABLE_CARD_COUNT);

    for (const cell of cells) {
      expect(cell).toHaveAttribute("draggable", "true");
    }
  },
  expectGroupingMoved = async function expectGroupingMoved(): Promise<void> {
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
  },
  draggingGroupingPersistsOrder =
    async function draggingGroupingPersistsOrder(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSummer();
        performDrag(
          cellFor("Open grouping Sub"),
          cellFor("1990 · 5"),
          DRAG_RIGHT_CLIENT_X,
        );
        await expectGroupingMoved();
      });
    },
  dragBackPersistsNothing =
    async function dragBackPersistsNothing(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSummer();
        performDrag(
          cellFor("Open grouping Sub"),
          cellFor("2020 · 1"),
          DRAG_LEFT_CLIENT_X,
        );

        expect(reorderNodes).not.toHaveBeenCalled();
        expect(canvasOrder()).toStrictEqual([
          "Open grouping Sub",
          "2020 · 1",
          "1990 · 5",
        ]);
      });
    },
  cardsInDraggableCells =
    async function cardsInDraggableCells(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSummer();
        expectReorderCells();

        expect(
          screen.getByRole("button", { name: "Actions for Sub" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Actions for 1 2020" }),
        ).toBeInTheDocument();
      });
    },
  tabbingAvoidsDragGrip =
    async function tabbingAvoidsDragGrip(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSummer();
        await expectTabbingAvoidsDragHandle(user);
      });
    },
  persistCases = [
    {
      scenario: draggingGroupingPersistsOrder,
      title:
        "dragging a grouping past its notes persists the order immediately",
    },
    {
      scenario: dragBackPersistsNothing,
      title: "a drag that lands a card back where it started persists nothing",
    },
  ],
  basicCases = [
    {
      scenario: cardsInDraggableCells,
      title: "every card sits in a draggable cell with an actions menu",
    },
    {
      scenario: tabbingAvoidsDragGrip,
      title: "tabbing through the canvas never lands on the drag grip",
    },
  ],
  scenarios = { basicCases, persistCases };

export default scenarios;
