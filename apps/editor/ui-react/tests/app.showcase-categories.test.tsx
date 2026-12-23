import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";

var {
    createCategory,
    createShowcaseNode,
    deleteCategory,
    deleteNode,
    duplicateNode,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    reorderNodes,
    updateNode,
  } = apiModule,
  { makeCategory, makeCollection, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule;

// The showcase category tests render the real shell (sidebar + routes) with the
// Web API mocked. The other screens are stubbed so the assertions land on the
// Showcase canvas, not their unrelated data loads.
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

const SUMMER_NODE = makeShowcaseNode({
    category_id: 1,
    id: 10,
    name: "Summer",
    node_type: "category",
  }),
  WINTER_NODE_ID = 11,
  CategoryAppProviders = function CategoryAppProviders(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <CategoryAppProviders />
      </MemoryRouter>,
    );
  },
  installCategoryApiMocks = function installCategoryApiMocks(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({
      categories: [
        makeCategory({ id: 1, name: "Summer", showcase_count: 1 }),
        makeCategory({ id: 2, name: "Vienna", showcase_count: 0 }),
      ],
    });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [SUMMER_NODE],
      showcase_id: 1,
    });
    vi.mocked(createCategory).mockResolvedValue({
      category: makeCategory({ id: 5, name: "Winter" }),
    });
    vi.mocked(createShowcaseNode).mockResolvedValue({
      node: makeShowcaseNode({
        category_id: 5,
        id: 50,
        name: "Winter",
        node_type: "category",
        position: 2,
      }),
    });
    vi.mocked(updateNode).mockResolvedValue({
      node: { ...SUMMER_NODE, name: "Monsoon" },
    });
    vi.mocked(deleteNode).mockResolvedValue({
      node: makeShowcaseNode({ id: 10 }),
    });
  },
  requireHTMLElement = function requireHTMLElement(
    value: unknown,
  ): HTMLElement {
    if (!(value instanceof HTMLElement)) {
      throw new TypeError("Expected an HTML element");
    }
    return value;
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    installCategoryApiMocks();
  },
  openNewCategoryDialog = async function openNewCategoryDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "New category" }),
    );

    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByRole("heading", { name: "New category" }),
    ).toBeInTheDocument();

    return dialog;
  },
  openNewCategoryTileAndType = async function openNewCategoryTileAndType(
    user: UserEvent,
    text: string,
  ): Promise<HTMLInputElement> {
    await user.click(
      await screen.findByRole("button", { name: "New category" }),
    );

    const input = screen.getByLabelText<HTMLInputElement>("Category name");

    await user.type(input, text);
    return input;
  },
  renameCategoryFromMenu = async function renameCategoryFromMenu(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Rename category…" }),
    );

    const input = screen.getByLabelText("Name");

    await user.clear(input);
    await user.type(input, name);
    await user.click(screen.getByRole("button", { name: "Save name" }));
  },
  openRenameCategoryInput = async function openRenameCategoryInput(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Rename category…" }),
    );

    const input = screen.getByLabelText("Name");

    await user.click(input);
    return input;
  },
  selectCategoryPoolOptionAndSave =
    async function selectCategoryPoolOptionAndSave(
      user: UserEvent,
      name: string,
    ): Promise<void> {
      await user.click(screen.getByRole("option", { name }));
      await user.click(screen.getByRole("button", { name: "Save name" }));
    },
  mockRootWithWinter = function mockRootWithWinter(): void {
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
  },
  expectCategoryHeadings = function expectCategoryHeadings(
    expected: readonly string[],
  ): void {
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading: LockedElement) => heading.textContent);

    expect(headings).toStrictEqual(expected);
  },
  mockThreeShowcasePool = function mockThreeShowcasePool(): void {
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({
          category_ids: [1],
          entry_count: 3,
          id: 1,
          name: "My showcase",
        }),
        makeShowcase({
          category_ids: [],
          entry_count: 0,
          id: 2,
          name: "Second",
        }),
        makeShowcase({
          category_ids: [1],
          entry_count: 2,
          id: 3,
          name: "Third",
        }),
      ],
    });
  },
  mockTwoShowcasePool = function mockTwoShowcasePool(): void {
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({
          category_ids: [1],
          entry_count: 3,
          id: 1,
          name: "My showcase",
        }),
        makeShowcase({
          category_ids: [],
          entry_count: 0,
          id: 2,
          name: "Second",
        }),
      ],
    });
  },
  openDuplicateCategoryDialog = async function openDuplicateCategoryDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
    );
    return screen.findByRole("dialog");
  },
  expectDuplicateCategoryDialogOptions =
    async function expectDuplicateCategoryDialogOptions(
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await waitFor(() => {
        expect(dialog).toContainElement(
          requireHTMLElement(document.activeElement),
        );
      });

      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByText(
          "Already in this showcase",
        ),
      ).resolves.toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
          name: /Third/,
        }),
      ).toBeDisabled();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
          name: /Second/,
        }),
      ).toBeChecked();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByText("0 entries"),
      ).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByText("2 entries"),
      ).toBeInTheDocument();
    },
  confirmDuplicateCategory = async function confirmDuplicateCategory(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const duplicateButton = within(
      domTypeGuards.requireHTMLElement(dialog),
    ).getByRole("button", {
      name: "Duplicate",
    });

    await waitFor(() => {
      expect(duplicateButton).toBeEnabled();
    });
    await user.click(duplicateButton);
  },
  expectCategoryDuplicateCompleted =
    async function expectCategoryDuplicateCompleted(): Promise<void> {
      await waitFor(() => {
        expect(duplicateNode).toHaveBeenCalledWith(
          SUMMER_NODE.id,
          2,
          undefined,
        );
      });

      await expect(
        screen.findByText("Duplicated Summer to Second"),
      ).resolves.toBeInTheDocument();

      await waitFor(() => {
        expect(getShowcases).toHaveBeenCalledTimes(2);
        expect(getCategories).toHaveBeenCalledTimes(2);
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Summer" }),
      ).toBeInTheDocument();
    },
  attemptRefusedCategoryDuplicate =
    async function attemptRefusedCategoryDuplicate(
      user: UserEvent,
      dialog: LockedHTMLElement,
    ): Promise<void> {
      const duplicateButton = within(
        domTypeGuards.requireHTMLElement(dialog),
      ).getByRole("button", {
        name: "Duplicate",
      });

      await waitFor(() => {
        expect(duplicateButton).toBeEnabled();
      });
      await user.click(duplicateButton);

      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByRole("alert"),
      ).resolves.toHaveTextContent("This category is already in the showcase.");
    },
  registerCategoryCanvasTests = function registerCategoryCanvasTests(): void {
    test("shows an expanded section per top-level category", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(screen.queryByText("0 entries")).not.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "New category" }),
        ).toBeInTheDocument();
      });
    });

    test("shows the expanded section and the add tile", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue({
          nodes: [
            {
              ...SUMMER_NODE,
              children: [
                makeShowcaseNode({
                  id: 40,
                  note: makeNote({
                    denomination: "1",
                    id: 100,
                    issue_date: "2020",
                  }),
                  note_id: 100,
                  parent_node_id: 10,
                }),
              ],
            },
          ],
          showcase_id: 1,
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "New category" }),
        ).toBeInTheDocument();
      });
    });

    test("view mode prints the direct entry and grouping counts under the title", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const note = makeShowcaseNode({
            id: 40,
            note: makeNote({ denomination: "1", id: 100, issue_date: "2020" }),
            note_id: 100,
            parent_node_id: 10,
          }),
          nestedNote = {
            ...note,
            id: 42,
            note: makeNote({ denomination: "2", id: 101, issue_date: "2021" }),
            note_id: 101,
            parent_node_id: 41,
          };
        vi.mocked(getShowcaseTree).mockResolvedValue({
          nodes: [
            {
              ...SUMMER_NODE,
              children: [
                note,
                makeShowcaseNode({
                  children: [nestedNote],
                  cover_note_id: 101,
                  id: 41,
                  name: "Proofs",
                  node_type: "grouping",
                  parent_node_id: 10,
                  position: 2,
                }),
              ],
            },
          ],
          showcase_id: 1,
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByText("1 entry · 1 grouping"),
        ).resolves.toBeInTheDocument();
      });
    });

    test("drops a count that is zero from the section meta", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue({
          nodes: [
            {
              ...SUMMER_NODE,
              children: [
                makeShowcaseNode({
                  id: 40,
                  note: makeNote({
                    denomination: "1",
                    id: 100,
                    issue_date: "2020",
                  }),
                  note_id: 100,
                  parent_node_id: 10,
                }),
              ],
            },
          ],
          showcase_id: 1,
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(screen.findByText("1 entry")).resolves.toBeInTheDocument();
        expect(screen.queryByText(/groupings?$/)).not.toBeInTheDocument();
      });
    });

    test("keeps an empty category visible so it can be filled", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
      });
    });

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
  },
  registerCategoryCanvasEditingTests =
    function registerCategoryCanvasEditingTests(): void {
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

          expect(
            screen.queryByLabelText("Category name"),
          ).not.toBeInTheDocument();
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
    },
  registerCategoryCanvasDuplicateTests =
    function registerCategoryCanvasDuplicateTests(): void {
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
    };

describe("the showcase category canvas", () => {
  registerCategoryCanvasTests();
  registerCategoryCanvasEditingTests();
  registerCategoryCanvasDuplicateTests();
});
