import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import categoriesDuplicateSupport from "./app.showcase-categories.duplicate-support";
import categoriesSupport from "./app.showcase-categories.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { deleteNode, duplicateNode, getShowcaseTree, reorderNodes, updateNode } =
    apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  { makeShowcaseNode } = fixturesModule,
  {
    SUMMER_NODE,
    WINTER_NODE_ID,
    expectCategoryHeadings,
    mockRootWithWinter,
    mockThreeShowcasePool,
    mockTwoShowcasePool,
    renameCategoryFromMenu,
    renderAt,
    setupTest,
  } = categoriesSupport,
  {
    attemptRefusedCategoryDuplicate,
    confirmDuplicateCategory,
    expectCategoryDuplicateCompleted,
    expectDuplicateCategoryDialogOptions,
    openDuplicateCategoryDialog,
  } = categoriesDuplicateSupport;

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
      duplicateNode: vi.fn(),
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

describe("the showcase category canvas", () => {
  test("a rename failure shows once, inside the dialog", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(updateNode).mockRejectedValueOnce(
        new Error("This category is already in the showcase."),
      );
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await renameCategoryFromMenu(user, "Winter");

      await waitFor(() => {
        expect(
          screen.getAllByText("This category is already in the showcase."),
        ).toHaveLength(1);
      });

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });

  test("removing a category confirms and deletes immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await user.click(
        await screen.findByRole("button", { name: "Actions for Summer" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Remove category…" }),
      );
      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Remove" }),
        );
      }

      await waitFor(() => {
        expect(deleteNode).toHaveBeenCalledWith(SUMMER_NODE.id);
      });

      expect(
        screen.queryByRole("heading", { name: "Summer" }),
      ).not.toBeInTheDocument();
    });
  });

  test("moving a category down persists the root order immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockRootWithWinter();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("heading", { name: "Summer" });
      await user.click(
        screen.getByRole("button", { name: "Actions for Summer" }),
      );
      await user.click(screen.getByRole("menuitem", { name: "Move down" }));

      await waitFor(() => {
        expect(reorderNodes).toHaveBeenCalledWith(1, undefined, [
          WINTER_NODE_ID,
          SUMMER_NODE.id,
        ]);
      });

      expectCategoryHeadings(["Winter", "Summer"]);
    });
  });

  test("a category section exposes its own actions menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          SUMMER_NODE,
          {
            ...SUMMER_NODE,
            category_id: 2,
            id: 11,
            name: "Winter",
            position: 2,
          },
        ],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("heading", { name: "Summer" });

      expect(
        screen.getByRole("button", { name: "Actions for Summer" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Actions for Winter" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Move Summer/ }),
      ).not.toBeInTheDocument();
    });
  });

  test("the duplicate item is disabled when there is no other showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await user.click(
        await screen.findByRole("button", { name: "Actions for Summer" }),
      );

      expect(
        screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
      ).toBeDisabled();
    });
  });

  test("duplicates a category into another showcase and confirms with a toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockThreeShowcasePool();
      vi.mocked(duplicateNode).mockResolvedValue({
        node: makeShowcaseNode({
          category_id: 1,
          id: 70,
          name: "Summer",
          node_type: "category",
        }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDuplicateCategoryDialog(user);

        await expectDuplicateCategoryDialogOptions(dialog);
        await confirmDuplicateCategory(user, dialog);
        await expectCategoryDuplicateCompleted();
      }
    });
  });

  test("a refused duplicate keeps the dialog open and shows the message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockTwoShowcasePool();
      vi.mocked(duplicateNode).mockRejectedValue(
        new Error("This category is already in the showcase."),
      );
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDuplicateCategoryDialog(user);

        await attemptRefusedCategoryDuplicate(user, dialog);

        expect(screen.getByRole("dialog")).toBeInTheDocument();
      }
    });
  });
});
