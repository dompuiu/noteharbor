import { expect, vi } from "vitest";
import { screen, waitFor } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import categoriesSupport from "./app.showcase-categories.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

const { deleteCategory, updateNode } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  { makeCategory } = fixturesModule,
  {
    SUMMER_NODE,
    openRenameCategoryInput,
    renameCategoryFromMenu,
    renderAt,
    selectCategoryPoolOptionAndSave,
    setupTest,
  } = categoriesSupport,
  openNewCategoryEditor = async function openNewCategoryEditor(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "New category" }),
    );
  },
  openCategorySuggestions = async function openCategorySuggestions(
    user: UserEvent,
  ): Promise<void> {
    await openNewCategoryEditor(user);
    await user.type(screen.getByLabelText("Category name"), "v");
    await user.keyboard("{ArrowDown}");
  },
  requestViennaSuggestionDelete = async function requestViennaSuggestionDelete(
    user: UserEvent,
  ): Promise<void> {
    await openCategorySuggestions(user);
    await user.click(
      screen.getByRole("button", {
        name: "Delete Vienna from the category pool",
      }),
    );
  },
  expectRenamePoolOptions =
    async function expectRenamePoolOptions(): Promise<void> {
      // The pool is the same list the New category dialog offers; the label this
      // Showcase already places is not a choice.
      await expect(
        screen.findByRole("option", { name: "Vienna" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("option", { name: /^Summer/ }),
      ).not.toBeInTheDocument();
    },
  expectCategoryTileClosed = function expectCategoryTileClosed(): void {
    expect(screen.queryByLabelText("Category name")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "New category" }),
    ).toBeInTheDocument();
  },
  selectViennaAndSave = async function selectViennaAndSave(
    user: UserEvent,
  ): Promise<void> {
    await selectCategoryPoolOptionAndSave(user, "Vienna");

    await waitFor(() => {
      expect(updateNode).toHaveBeenCalledWith(SUMMER_NODE.id, {
        name: "Vienna",
      });
    });

    await expect(
      screen.findByRole("heading", { name: "Vienna" }),
    ).resolves.toBeInTheDocument();
  },
  deletingSuggestionRemovesFromPool =
    async function deletingSuggestionRemovesFromPool(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        vi.mocked(deleteCategory).mockResolvedValue({
          category: makeCategory({ id: 2, name: "Vienna" }),
        });
        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
        await requestViennaSuggestionDelete(user);

        await waitFor(() => {
          expect(deleteCategory).toHaveBeenCalledWith(2);
        });

        expect(
          screen.queryByRole("option", { name: "Vienna" }),
        ).not.toBeInTheDocument();
      });
    },
  refusedDeleteKeepsSuggestion =
    async function refusedDeleteKeepsSuggestion(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        vi.mocked(deleteCategory).mockRejectedValue(
          new Error("This category is placed in 2 showcases."),
        );
        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
        await requestViennaSuggestionDelete(user);

        await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
          "This category is placed in 2 showcases.",
        );
        expect(
          screen.getByRole("option", { name: "Vienna" }),
        ).toBeInTheDocument();
      });
    },
  suggestionsHiddenUntilArrowDown =
    async function suggestionsHiddenUntilArrowDown(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
        await openNewCategoryEditor(user);

        // Like the tags field: the list opens on demand, not with the field.
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

        await user.keyboard("{ArrowDown}");

        await expect(
          screen.findByRole("option", { name: "Vienna" }),
        ).resolves.toBeInTheDocument();
      });
    },
  suggestionsFloatAbovePage =
    async function suggestionsFloatAbovePage(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
        await openNewCategoryEditor(user);
        await user.keyboard("{ArrowDown}");

        {
          const listbox = await screen.findByRole("listbox");

          // Portaled to the body with fixed positioning, so opening it never
          // Shifts the Add/Cancel actions below the field.
          expect(listbox.parentElement).toBe(document.body);
          expect(listbox).toHaveStyle({ position: "fixed" });
        }
      });
    },
  escapeClosesCategoryTile =
    async function escapeClosesCategoryTile(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
        await openNewCategoryEditor(user);
        // The list is open; Esc skips dismissing just the list and closes
        // The whole tile instead.
        await user.keyboard("{ArrowDown}");

        await expect(
          screen.findByRole("option", { name: "Vienna" }),
        ).resolves.toBeInTheDocument();

        await user.keyboard("{Escape}");
        expectCategoryTileClosed();
      });
    },
  renamingWritesImmediately =
    async function renamingWritesImmediately(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));
        await renameCategoryFromMenu(user, "Monsoon");

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(SUMMER_NODE.id, {
            name: "Monsoon",
          });
        });

        await expect(
          screen.findByRole("heading", { name: "Monsoon" }),
        ).resolves.toBeInTheDocument();
      });
    },
  renameDialogAdoptsPickedLabel =
    async function renameDialogAdoptsPickedLabel(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        vi.mocked(updateNode).mockResolvedValueOnce({
          node: { ...SUMMER_NODE, category_id: 2, name: "Vienna" },
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openRenameCategoryInput(user);
        await expectRenamePoolOptions();
        await selectViennaAndSave(user);
      });
    },
  scenarioCases = [
    {
      scenario: deletingSuggestionRemovesFromPool,
      title: "deleting an unused suggestion removes it from the pool list",
    },
    {
      scenario: refusedDeleteKeepsSuggestion,
      title: "a refused delete keeps the suggestion and shows the message",
    },
    {
      scenario: suggestionsHiddenUntilArrowDown,
      title: "suggestions stay hidden until ArrowDown opens them",
    },
    {
      scenario: suggestionsFloatAbovePage,
      title: "suggestions float above the page instead of pushing content",
    },
    {
      scenario: escapeClosesCategoryTile,
      title: "escape in the field closes the tile like Cancel",
    },
    {
      scenario: renamingWritesImmediately,
      title: "renaming a category writes immediately from its menu",
    },
    {
      scenario: renameDialogAdoptsPickedLabel,
      title:
        "the rename dialog offers the category pool and adopts a picked label",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
