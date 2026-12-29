import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type ApiTypes from "../src/types/api";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import categoriesDuplicateSupport from "./app.showcase-categories.duplicate-support";
import categoriesSupport from "./app.showcase-categories.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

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
  } = categoriesDuplicateSupport,
  duplicatedCategoryNode: DomainTypes.ShowcaseNode = makeShowcaseNode({
    category_id: 1,
    id: 70,
    name: "Summer",
    node_type: "category",
  }),
  summerAndWinterTree: ApiTypes.ShowcaseTreePayload = {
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
  },
  removeSummerCategory = async function removeSummerCategory(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Remove category…" }),
    );

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
  },
  moveSummerDownFromMenu = async function moveSummerDownFromMenu(
    user: UserEvent,
  ): Promise<void> {
    await screen.findByRole("heading", { name: "Summer" });
    await user.click(
      screen.getByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Move down" }));
  },
  renameFailureShowsOnce =
    async function renameFailureShowsOnce(): Promise<void> {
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
    },
  removingCategoryConfirmsAndDeletes =
    async function removingCategoryConfirmsAndDeletes(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));
        await removeSummerCategory(user);

        await waitFor(() => {
          expect(deleteNode).toHaveBeenCalledWith(SUMMER_NODE.id);
        });

        expect(
          screen.queryByRole("heading", { name: "Summer" }),
        ).not.toBeInTheDocument();
      });
    },
  movingCategoryDownPersistsOrder =
    async function movingCategoryDownPersistsOrder(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockRootWithWinter();
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await moveSummerDownFromMenu(user);

        await waitFor(() => {
          expect(reorderNodes).toHaveBeenCalledWith(1, undefined, [
            WINTER_NODE_ID,
            SUMMER_NODE.id,
          ]);
        });

        expectCategoryHeadings(["Winter", "Summer"]);
      });
    },
  categorySectionExposesActionsMenu =
    async function categorySectionExposesActionsMenu(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue(summerAndWinterTree);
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
    },
  duplicateDisabledWithoutAnotherShowcase =
    async function duplicateDisabledWithoutAnotherShowcase(): Promise<void> {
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
    },
  duplicatesCategoryAndConfirmsToast =
    async function duplicatesCategoryAndConfirmsToast(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockThreeShowcasePool();
        vi.mocked(duplicateNode).mockResolvedValue({
          node: duplicatedCategoryNode,
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));

        {
          const dialog = await openDuplicateCategoryDialog(user);

          await expectDuplicateCategoryDialogOptions(dialog);
          await confirmDuplicateCategory(user, dialog);
          await expectCategoryDuplicateCompleted();
        }
      });
    },
  refusedDuplicateKeepsDialogOpen =
    async function refusedDuplicateKeepsDialogOpen(): Promise<void> {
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
    },
  scenarioCases = [
    {
      scenario: renameFailureShowsOnce,
      title: "a rename failure shows once, inside the dialog",
    },
    {
      scenario: removingCategoryConfirmsAndDeletes,
      title: "removing a category confirms and deletes immediately",
    },
    {
      scenario: movingCategoryDownPersistsOrder,
      title: "moving a category down persists the root order immediately",
    },
    {
      scenario: categorySectionExposesActionsMenu,
      title: "a category section exposes its own actions menu",
    },
    {
      scenario: duplicateDisabledWithoutAnotherShowcase,
      title: "the duplicate item is disabled when there is no other showcase",
    },
    {
      scenario: duplicatesCategoryAndConfirmsToast,
      title:
        "duplicates a category into another showcase and confirms with a toast",
    },
    {
      scenario: refusedDuplicateKeepsDialogOpen,
      title: "a refused duplicate keeps the dialog open and shows the message",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
