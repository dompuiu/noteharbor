import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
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

// The merged Add dialog is one surface for notes and catalog shells. These tests
// Drive the real shell with the web API mocked and check that picking notes
// Writes immediately, with no draft Save.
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
      deleteShowcase: vi.fn(),
      getAllNotes: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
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

const {
    createCatalogEntry,
    createShowcaseNode,
    getAllNotes,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
  } = apiModule,
  { makeCollection, makeNote, makeShowcase, makeShowcaseNode } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  note = function note(
    overrides: Readonly<Partial<DomainTypes.Note>>,
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22",
      denomination: "1 leu",
      id: 0,
      issue_date: "1917",
      ...overrides,
    });
  },
  categoryNode = function categoryNode(
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children,
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  ShowcaseNoteAppProviders = function ShowcaseNoteAppProviders(): JSX.Element {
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
        <ShowcaseNoteAppProviders />
      </MemoryRouter>,
    );
  },
  openAddDialog = async function openAddDialog(): Promise<{
    dialog: HTMLElement;
    user: UserEvent;
  }> {
    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("link", { name: "Kingdom" });
    await user.click(
      await screen.findByRole("button", { name: "Add a note or placeholder" }),
    );
    {
      const dialog = await screen.findByRole("dialog", {
        name: "Add to “Summer”",
      });
      await within(dialog).findByText("1 leu · 1917");
      return { dialog, user };
    }
  },
  NOTE_A_ID = 101,
  NOTE_B_ID = 102,
  NOTE_C_ID = 103,
  NOTE_D_ID = 104,
  NOTE_E_ID = 105,
  NOTE_A = note({
    catalog_number: "22",
    id: NOTE_A_ID,
    issue_date: "1917",
  }),
  NOTE_B = note({
    catalog_number: "22a",
    id: NOTE_B_ID,
    issue_date: "1920",
  }),
  NOTE_C = note({
    catalog_number: "220",
    denomination: "2 lei",
    id: NOTE_C_ID,
    issue_date: "1920",
  }),
  NOTE_D = note({
    catalog_number: "500",
    denomination: "100 lei",
    id: NOTE_D_ID,
    issue_date: "1943",
  }),
  NOTE_E = note({
    catalog_number: "M1",
    denomination: "5 lei",
    id: NOTE_E_ID,
    issue_date: "1950",
  }),
  filterAndPickNotes = async function filterAndPickNotes(
    user: ReturnType<typeof userEvent.setup>,
    dialog: LockedHTMLElement,
    filter: LockedHTMLElement,
  ): Promise<void> {
    await user.type(domTypeGuards.requireElement(filter), "22{Enter}");
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: "Select all visible notes",
      }),
    );
    await user.type(domTypeGuards.requireElement(filter), "220{Enter}");
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: /2 lei · 1920/,
      }),
    );
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Kingdom" }),
        makeCollection({ id: 2, name: "Inflation" }),
      ],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [categoryNode()],
      showcase_id: 1,
    });
    vi.mocked(getAllNotes).mockImplementation(async (collections) => {
      await Promise.resolve();
      const returnValue = {
        notes: collections.flatMap((collection) => {
          let value = [NOTE_D, NOTE_E];
          if (collection.id === 1) {
            value = [NOTE_A, NOTE_B, NOTE_C];
          }
          return value.map((entry) => {
            const returnValue = {
              ...entry,
              collection_id: collection.id,
              collection_name: collection.name,
              collection_order: collection.id,
            };
            return returnValue;
          });
        }),
      };
      return returnValue;
    });
    vi.mocked(createShowcaseNode).mockResolvedValue({ nodes: [] });
  },
  openItemMenu = async function openItemMenu(): Promise<UserEvent> {
    const user = userEvent.setup();
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        categoryNode([
          makeShowcaseNode({ id: 40, note: NOTE_A, note_id: NOTE_A_ID }),
        ]),
      ],
      showcase_id: 1,
    });

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await user.click(
      await screen.findByRole("button", { name: /Actions for 1 leu/ }),
    );
    return user;
  };

describe("the merged add dialog", () => {
  test("lists notes across collections", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openAddDialog();

      await expect(
        screen.findByText("1 leu · 1917"),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("100 lei · 1943")).toBeInTheDocument();
    });
  });

  test("keeps the catalog family rule when filtering", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user, dialog } = await openAddDialog();

      await user.type(
        within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
        "22{Enter}",
      );

      expect(screen.getByText("1 leu · 1917")).toBeInTheDocument();
      expect(screen.getByText("1 leu · 1920")).toBeInTheDocument();
      expect(screen.queryByText("2 lei · 1920")).not.toBeInTheDocument();
      expect(screen.queryByText("100 lei · 1943")).not.toBeInTheDocument();
    });
  });

  test("a letter catalog filter finds letter-prefixed numbers", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user, dialog } = await openAddDialog();

      await user.type(
        within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
        "M{Enter}",
      );

      expect(screen.getByText("5 lei · 1950")).toBeInTheDocument();
      expect(screen.queryByText("100 lei · 1943")).not.toBeInTheDocument();
      expect(screen.queryByText("1 leu · 1917")).not.toBeInTheDocument();
    });
  });

  test("selections accumulate across filters, then Add selected writes at once", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(createShowcaseNode).mockResolvedValue({
        nodes: [
          makeShowcaseNode({ id: 201, note: NOTE_A, note_id: NOTE_A_ID }),
          makeShowcaseNode({ id: 202, note: NOTE_B, note_id: NOTE_B_ID }),
          makeShowcaseNode({ id: 203, note: NOTE_C, note_id: NOTE_C_ID }),
        ],
      });

      const { user, dialog } = await openAddDialog(),
        filter = within(dialog).getByRole("searchbox", {
          name: "Filter Catalog",
        });

      await filterAndPickNotes(user, dialog, filter);

      await user.click(
        within(dialog).getByRole("button", { name: "Add selected (3)" }),
      );

      await waitFor(() => {
        expect(createShowcaseNode).toHaveBeenCalledWith(1, {
          note_ids: [NOTE_A_ID, NOTE_B_ID, NOTE_C_ID],
          parent_id: 10,
          type: "notes",
        });
      });
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      await expect(
        screen.findByRole("button", { name: "Pick 22 · 1917 · 1 leu" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "All (3)" }),
      ).toBeInTheDocument();
    });
  });

  test("deselect all removes only the currently filtered picks", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(createShowcaseNode).mockResolvedValue({
        nodes: [
          makeShowcaseNode({ id: 201, note: NOTE_A, note_id: NOTE_A_ID }),
          makeShowcaseNode({ id: 202, note: NOTE_B, note_id: NOTE_B_ID }),
        ],
      });

      const { user, dialog } = await openAddDialog(),
        filter = within(dialog).getByRole("searchbox", {
          name: "Filter Catalog",
        });

      await filterAndPickNotes(user, dialog, filter);

      expect(
        within(dialog).getByRole("button", { name: "Add selected (3)" }),
      ).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole("checkbox", {
          name: "Select all visible notes",
        }),
      );

      expect(
        within(dialog).getByRole("button", { name: "Add selected (2)" }),
      ).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole("button", { name: "Add selected (2)" }),
      );

      await waitFor(() => {
        expect(createShowcaseNode).toHaveBeenCalledWith(1, {
          note_ids: [NOTE_A_ID, NOTE_B_ID],
          parent_id: 10,
          type: "notes",
        });
      });
    });
  });

  test("the Placeholder tab creates planned placeholders with no note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(createCatalogEntry).mockResolvedValue({
        node: makeShowcaseNode({
          entry: {
            catalog_number: "500",
            denomination: "",
            issue_date: "",
            notes: "",
            source: "",
          },
          id: 301,
          node_type: "catalog_entry",
        }),
      });

      const { user, dialog } = await openAddDialog();
      await user.click(
        within(dialog).getByRole("tab", { name: "Placeholder" }),
      );
      await user.type(within(dialog).getByLabelText("Catalog numbers"), "500");
      await user.click(
        within(dialog).getByRole("button", { name: "Add 1 placeholder" }),
      );

      await waitFor(() => {
        expect(createCatalogEntry).toHaveBeenCalledWith(1, {
          entry: {
            catalog_number: "500",
            denomination: "",
            issue_date: "",
            notes: "",
            source: "",
          },
          parentId: 10,
        });
      });

      await expect(
        screen.findByRole("button", {
          name: /is unseen\. Replace with note/,
        }),
      ).resolves.toBeInTheDocument();
    });
  });
});

describe("per-item add actions", () => {
  const CASES = [
    { action: "Add note after", tab: "Notes" },
    { action: "Add placeholder after", tab: "Placeholder" },
    { action: "Add grouping after", tab: "Grouping" },
  ];

  test("orders the add actions notes, placeholder, then grouping", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openItemMenu();

      const labels = within(await screen.findByRole("menu"))
        .getAllByRole("menuitem")
        .map((item: LockedElement) => item.textContent)
        .filter((label) => label.startsWith("Add "));

      expect(labels).toStrictEqual([
        "Add note after",
        "Add placeholder after",
        "Add grouping after",
      ]);
    });
  });

  test.each(CASES)(
    "$action opens the dialog on the $tab tab",
    async ({
      action,
      tab,
    }: {
      readonly action: string;
      readonly tab: string;
    }) => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await openItemMenu();

        await user.click(await screen.findByRole("menuitem", { name: action }));

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Add to “Summer”",
          });
          for (const name of ["Notes", "Placeholder", "Grouping"]) {
            expect(within(dialog).getByRole("tab", { name })).toHaveAttribute(
              "aria-selected",
              String(name === tab),
            );
          }

          expect(
            within(dialog).getByText(/after the chosen item/),
          ).toBeInTheDocument();
        }
      });
    },
  );
});

describe("the add dialog's focus", () => {
  test("opening the dialog moves focus to the filter", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { dialog } = await openAddDialog();

      expect(
        within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
      ).toHaveFocus();
    });
  });
});

describe("a note already in the node", () => {
  test("shows added and its checkbox is disabled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          categoryNode([
            makeShowcaseNode({ id: 40, note: NOTE_A, note_id: NOTE_A_ID }),
          ]),
        ],
        showcase_id: 1,
      });

      const { dialog } = await openAddDialog(),
        checkbox = within(dialog).getByRole("checkbox", {
          name: /1 leu · 1917/,
        });

      expect(checkbox).toBeDisabled();
      expect(within(dialog).getByText("Added")).toBeInTheDocument();
    });
  });
});
