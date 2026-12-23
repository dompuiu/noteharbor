import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import nestingSupportModule from "./app.showcase-nesting.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    CATEGORY_NODE_ID,
    MOVE_TO_CATEGORY_POSITION,
    NESTED_NOTE_NODE_ID,
    renderAt,
    setupTest,
  } = nestingSupportModule,
  { moveNode } = apiModule,
  { SHOWCASE_ROUTES } = routesModule;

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
  test("the menu moves an item out of its grouping in one level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Gold" });
      await user.click(
        screen.getByRole("button", { name: "Open grouping Gold" }),
      );

      await user.click(
        await screen.findByRole("button", { name: "Actions for 10 1910" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Move out one level" }),
      );

      await waitFor(() => {
        expect(moveNode).toHaveBeenCalledWith(
          NESTED_NOTE_NODE_ID,
          CATEGORY_NODE_ID,
          MOVE_TO_CATEGORY_POSITION,
        );
      });
    });
  });

  test("a card already on its level has no Move out action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Gold" });

      await user.click(
        screen.getByRole("button", { name: "Actions for 1 2020" }),
      );

      expect(
        screen.queryByRole("menuitem", { name: "Move out one level" }),
      ).not.toBeInTheDocument();
    });
  });
});
