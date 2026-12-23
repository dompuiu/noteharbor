import { act, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import nestingDrawerSupportModule from "./app.showcase-nesting.drawer.support";
import nestingSupportModule from "./app.showcase-nesting.support";
import runWithSetupModule from "./support/run-with-setup";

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
  } = nestingDrawerSupportModule;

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
});
