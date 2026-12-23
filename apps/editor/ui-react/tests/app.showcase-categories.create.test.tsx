import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import categoriesSupport from "./app.showcase-categories.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { createCategory, createShowcaseNode } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  { makeShowcaseNode } = fixturesModule,
  { openNewCategoryDialog, openNewCategoryTileAndType, renderAt, setupTest } =
    categoriesSupport;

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
  test("adding a typed name creates the placement immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(createShowcaseNode).mockResolvedValue({
        node: makeShowcaseNode({
          category_id: 5,
          id: 50,
          name: "Winter",
          node_type: "category",
          position: 2,
        }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openNewCategoryDialog(user);

        await user.type(
          within(dialog).getByLabelText("Category name"),
          "Winter",
        );
        await user.click(
          within(dialog).getByRole("button", { name: "Add category" }),
        );

        await waitFor(() => {
          expect(createShowcaseNode).toHaveBeenCalledWith(1, {
            name: "Winter",
            type: "category",
          });
        });

        await expect(
          screen.findByRole("heading", { name: "Winter" }),
        ).resolves.toBeInTheDocument();
        expect(createCategory).not.toHaveBeenCalled();
      }
    });
  });

  test("keyboard navigates suggestions and Enter fills the field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      {
        const input = await openNewCategoryTileAndType(user, "v");

        await user.keyboard("{ArrowDown}{Enter}");

        expect(input).toHaveValue("Vienna");
        // Picking fills the field only; staging still waits for Add category.
        expect(createShowcaseNode).not.toHaveBeenCalled();
        expect(
          screen.queryByRole("heading", { name: "Vienna" }),
        ).not.toBeInTheDocument();
      }
    });
  });
});
