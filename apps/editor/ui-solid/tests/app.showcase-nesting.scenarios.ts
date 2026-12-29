/* oxlint-disable eslint/sort-imports -- The app showcase-nesting scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { screen, within } from "./support/solid-testing-library";
import { expect } from "vitest";
import nestingDrawerSupportModule from "./app.showcase-nesting.drawer.support";
import nestingSupportModule from "./app.showcase-nesting.support";
import runWithSetupModule from "./support/run-with-setup";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

const {
    DEEP_GROUP_NODE_ID,
    EMPTY_GROUP_NODE_ID,
    GOLD_GROUP_NODE_ID,
    NOTE_A_NODE_ID,
    cellFor,
    dragEvent,
    drop,
    requireElement,
    setupTest,
  } = nestingSupportModule,
  {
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
  } = nestingDrawerSupportModule,
  findSpringDrawer = function findSpringDrawer(): HTMLElement {
    return requireElement(
      document.querySelector<HTMLElement>(".showcase-spring-drawer"),
    );
  },
  expectNoteMovedIntoEmpty = function expectNoteMovedIntoEmpty(): void {
    const emptyCell = cellFor("Open grouping Empty");

    expect(within(emptyCell).getByText(/1 note/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "2020 · 1" }),
    ).not.toBeInTheDocument();
  },
  expectDrawerSurvivesDragLeave = function expectDrawerSurvivesDragLeave(
    target: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    act(() => {
      target.dispatchEvent(
        dragEvent("dragleave", {
          dataTransfer,
          relatedTarget: document.body,
        }),
      );
    });

    expect(document.querySelector(".showcase-spring-drawer")).not.toBeNull();
  },
  expectDrawerOpenOnSurface = async function expectDrawerOpenOnSurface(
    drawer: LockedHTMLElement,
    dataTransfer: TestDataTransfer,
  ): Promise<void> {
    await dropOnDrawerSurface(drawer, dataTransfer);
    await waitForMoveNodeCall(NOTE_A_NODE_ID, GOLD_GROUP_NODE_ID, 2);
  },
  expectDrawerOnGoldSpring = function expectDrawerOnGoldSpring(): void {
    expect(document.querySelector(".showcase-spring-drawer")).toHaveAttribute(
      "data-showcase-spring",
      "21",
    );
  },
  startGoldSpringDrag = async function startGoldSpringDrag(): Promise<{
    dataTransfer: TestDataTransfer;
    drawer: HTMLElement;
    target: HTMLElement;
  }> {
    await renderShowcaseWithGrouping("Gold");

    const { dataTransfer, target } = dragCellOnto("Open grouping Gold");

    await waitForSpringHold();
    return { dataTransfer, drawer: findSpringDrawer(), target };
  },
  pressEscapeKey = function pressEscapeKey(): void {
    act(() => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
  },
  dropOnEmptyGrouping = async function dropOnEmptyGrouping(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      await renderShowcaseWithGrouping("Empty");

      const { dataTransfer, target } = dragCellOnto("Open grouping Empty");

      drop(target, dataTransfer);
      await waitForMoveNodeCall(NOTE_A_NODE_ID, EMPTY_GROUP_NODE_ID, 0);
      expectNoteMovedIntoEmpty();
    });
  },
  holdGroupingOpensDropRows =
    async function holdGroupingOpensDropRows(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Gold");

        const { dataTransfer } = dragCellOnto("Open grouping Gold"),
          drawer = await waitForSpringHoldDrawer();

        expect(drawer).not.toBeNull();
        expect(within(drawer).getByText(/Inside/)).toBeInTheDocument();

        await dropOnDrawerRow(drawer, dataTransfer);
        await waitForMoveNodeCall(NOTE_A_NODE_ID, GOLD_GROUP_NODE_ID, 0);
      });
    },
  drawerSurvivesEdgeCrossing =
    async function drawerSurvivesEdgeCrossing(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { dataTransfer, drawer, target } = await startGoldSpringDrag();

        expect(drawer).not.toBeNull();

        // The card ends above its drawer and a gap separates them; the browser
        // Fires a leave on the cell there, which must not unmount the rows.
        expectDrawerSurvivesDragLeave(target, dataTransfer);

        // The drawer's own surface (its title and padding) is a drop target too:
        // Releasing there appends to the grouping rather than doing nothing.
        await expectDrawerOpenOnSurface(drawer, dataTransfer);
      });
    },
  drawerSurvivesOtherContainer =
    async function drawerSurvivesOtherContainer(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        await renderShowcaseWithGrouping("Gold");

        const { dataTransfer } = dragCellOnto("Open grouping Gold");

        await waitForSpringHold();

        expectDrawerOnGoldSpring();
        dragOverEmptyGroupingCell(dataTransfer);

        // The new spring is still filling; the rows already open must not unmount
        // Until the 450 ms swap.
        expectDrawerOnGoldSpring();
      });
    },
  escapeClosesDrawer = async function escapeClosesDrawer(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      await renderShowcaseWithGrouping("Gold");

      dragCellOnto("Open grouping Gold");
      await waitForSpringHold();

      expect(document.querySelector(".showcase-spring-drawer")).not.toBeNull();

      pressEscapeKey();

      expect(document.querySelector(".showcase-spring-drawer")).toBeNull();
      expect(document.querySelector(".showcase-drag-outcome")).not.toBeNull();
    });
  },
  nestedIntoRowAppends = async function nestedIntoRowAppends(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      setupDeepGroupingTree();
      await renderShowcaseWithGrouping("Gold");

      const { dataTransfer } = dragCellOnto("Open grouping Gold");

      await waitForSpringHold();

      {
        const drawer = findSpringDrawer();

        expect(drawer).not.toBeNull();

        await dropOnSpringIntoRow(drawer, dataTransfer);
        await waitForMoveNodeCall(NOTE_A_NODE_ID, DEEP_GROUP_NODE_ID, 1);
      }
    });
  },
  draggingCases = [
    {
      scenario: dropOnEmptyGrouping,
      title: "dropping a note on a grouping's middle moves it inside",
    },
    {
      scenario: holdGroupingOpensDropRows,
      title:
        "holding a grouping's middle opens its children as precise drop rows",
    },
    {
      scenario: drawerSurvivesEdgeCrossing,
      title:
        "the open spring drawer survives the pointer crossing its card's edge",
    },
    {
      scenario: drawerSurvivesOtherContainer,
      title: "the open drawer survives a pass over another container's middle",
    },
    {
      scenario: escapeClosesDrawer,
      title: "escape closes the open drawer before it ends the drag",
    },
  ],
  intoRowCases = [
    {
      scenario: nestedIntoRowAppends,
      title: "a nested grouping's Into row appends to the end of that grouping",
    },
  ],
  scenarios = { draggingCases, intoRowCases };

export default scenarios;
