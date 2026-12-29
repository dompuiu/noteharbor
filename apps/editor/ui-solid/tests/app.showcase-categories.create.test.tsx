import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import categoriesSupport from "./app.showcase-categories.support";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { createCategory, createShowcaseNode } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  { makeShowcaseNode } = fixturesModule,
  { openNewCategoryDialog, openNewCategoryTileAndType, renderAt, setupTest } =
    categoriesSupport,
  mockWinterCategoryCreation = function mockWinterCategoryCreation(): void {
    vi.mocked(createShowcaseNode).mockResolvedValue({
      node: makeShowcaseNode({
        category_id: 5,
        id: 50,
        name: "Winter",
        node_type: "category",
        position: 2,
      }),
    });
  },
  submitWinterCategory = async function submitWinterCategory(
    user: ReturnType<typeof userEvent.setup>,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const content = within(domTypeGuards.requireHTMLElement(dialog));

    await user.type(content.getByLabelText("Category name"), "Winter");
    await user.click(content.getByRole("button", { name: "Add category" }));
  },
  expectWinterCategoryCreated =
    async function expectWinterCategoryCreated(): Promise<void> {
      await waitFor(() => {
        expect(createShowcaseNode).toHaveBeenCalledWith(1, {
          name: "Winter",
          type: "category",
        });
      });

      await expect(
        screen.findByRole("heading", { name: "Winter" }),
      ).resolves.toBeInTheDocument();
    },
  addingTypedNameCreates =
    async function addingTypedNameCreates(): Promise<void> {
      const user = userEvent.setup();
      mockWinterCategoryCreation();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openNewCategoryDialog(user);
        await submitWinterCategory(user, dialog);
        await expectWinterCategoryCreated();

        expect(createCategory).not.toHaveBeenCalled();
      }
    },
  keyboardNavigatesSuggestionsEnter =
    async function keyboardNavigatesSuggestionsEnter(): Promise<void> {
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
    };

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-pages.api");
  return { default: apiMock };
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

    await runWithSetupModule(setupTest, addingTypedNameCreates);
  });

  test("keyboard navigates suggestions and Enter fills the field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, keyboardNavigatesSuggestionsEnter);
  });
});
