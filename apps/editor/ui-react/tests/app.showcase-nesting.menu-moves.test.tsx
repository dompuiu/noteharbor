import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import nestingDrawerSupportModule from "./app.showcase-nesting.drawer.support";
import nestingMenuSupportModule from "./app.showcase-nesting.menu.support";
import nestingSupportModule from "./app.showcase-nesting.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    CATEGORY_NODE_ID,
    EMPTY_GROUP_NODE_ID,
    GOLD_GROUP_NODE_ID,
    MOVE_TO_CATEGORY_POSITION,
    MOVE_WITHIN_CATEGORY_POSITION,
    NESTED_NOTE_NODE_ID,
    NOTE_A_NODE_ID,
    drop,
    requireElement,
    setupTest,
  } = nestingSupportModule,
  { dragCellOnto, renderShowcaseWithGrouping, waitForMoveNodeCall } =
    nestingDrawerSupportModule,
  {
    dragNestedNoteToAncestorRail,
    dropOnAncestorLevelChip,
    moveOption,
    openMoveIntoDialog,
  } = nestingMenuSupportModule,
  { moveNode } = apiModule;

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
        await user.click(within(dialog).getByRole("button", { name: "Move" }));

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

        await user.click(within(dialog).getByRole("button", { name: "Move" }));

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
        await user.click(within(dialog).getByRole("button", { name: "Move" }));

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
});
