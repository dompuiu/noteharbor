import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import categoriesSupport from "./app.showcase-categories.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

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
  } = categoriesSupport;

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
  test("deleting an unused suggestion removes it from the pool list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(deleteCategory).mockResolvedValue({
        category: makeCategory({ id: 2, name: "Vienna" }),
      });
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await user.click(
        await screen.findByRole("button", { name: "New category" }),
      );
      await user.type(screen.getByLabelText("Category name"), "v");
      await user.keyboard("{ArrowDown}");

      await user.click(
        screen.getByRole("button", {
          name: "Delete Vienna from the category pool",
        }),
      );

      await waitFor(() => {
        expect(deleteCategory).toHaveBeenCalledWith(2);
      });

      expect(
        screen.queryByRole("option", { name: "Vienna" }),
      ).not.toBeInTheDocument();
    });
  });

  test("a refused delete keeps the suggestion and shows the message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(deleteCategory).mockRejectedValue(
        new Error("This category is placed in 2 showcases."),
      );
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await user.click(
        await screen.findByRole("button", { name: "New category" }),
      );
      await user.type(screen.getByLabelText("Category name"), "v");
      await user.keyboard("{ArrowDown}");

      await user.click(
        screen.getByRole("button", {
          name: "Delete Vienna from the category pool",
        }),
      );

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "This category is placed in 2 showcases.",
      );
      expect(
        screen.getByRole("option", { name: "Vienna" }),
      ).toBeInTheDocument();
    });
  });

  test("suggestions stay hidden until ArrowDown opens them", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await user.click(
        await screen.findByRole("button", { name: "New category" }),
      );

      // Like the tags field: the list opens on demand, not with the field.
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

      await user.keyboard("{ArrowDown}");

      await expect(
        screen.findByRole("option", { name: "Vienna" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("suggestions float above the page instead of pushing content", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await user.click(
        await screen.findByRole("button", { name: "New category" }),
      );
      await user.keyboard("{ArrowDown}");

      {
        const listbox = await screen.findByRole("listbox");

        // Portaled to the body with fixed positioning, so opening it never
        // Shifts the Add/Cancel actions below the field.
        expect(listbox.parentElement).toBe(document.body);
        expect(listbox).toHaveStyle({ position: "fixed" });
      }
    });
  });

  test("escape in the field closes the tile like Cancel", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await user.click(
        await screen.findByRole("button", { name: "New category" }),
      );
      // The list is open; Esc skips dismissing just the list and closes
      // The whole tile instead.
      await user.keyboard("{ArrowDown}");

      await expect(
        screen.findByRole("option", { name: "Vienna" }),
      ).resolves.toBeInTheDocument();

      await user.keyboard("{Escape}");

      expect(screen.queryByLabelText("Category name")).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "New category" }),
      ).toBeInTheDocument();
    });
  });

  test("renaming a category writes immediately from its menu", async () => {
    expect.hasAssertions();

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
  });

  test("the rename dialog offers the category pool and adopts a picked label", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(updateNode).mockResolvedValueOnce({
        node: { ...SUMMER_NODE, category_id: 2, name: "Vienna" },
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openRenameCategoryInput(user);

      // The pool is the same list the New category dialog offers; the label this
      // Showcase already places is not a choice.
      await expect(
        screen.findByRole("option", { name: "Vienna" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("option", { name: /^Summer/ }),
      ).not.toBeInTheDocument();

      await selectCategoryPoolOptionAndSave(user, "Vienna");

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(SUMMER_NODE.id, {
          name: "Vienna",
        });
      });

      await expect(
        screen.findByRole("heading", { name: "Vienna" }),
      ).resolves.toBeInTheDocument();
    });
  });
});
