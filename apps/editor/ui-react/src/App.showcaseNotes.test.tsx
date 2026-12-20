import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

// The merged Add dialog is one surface for notes and catalog shells. These tests
// Drive the real shell with the web API mocked and check that picking notes
// Writes immediately, with no draft Save.
vi.mock("./lib/api", () => ({
  createCatalogEntry: vi.fn(),
  createCategory: vi.fn(),
  createCollection: vi.fn(),
  createShowcase: vi.fn(),
  createShowcaseNode: vi.fn(),
  deleteCategory: vi.fn(),
  deleteCollection: vi.fn(),
  deleteNode: vi.fn(),
  deleteShowcase: vi.fn(),
  getCategories: vi.fn(),
  getCollections: vi.fn(),
  getHealth: vi.fn(),
  getAllNotes: vi.fn(),
  getShowcases: vi.fn(),
  getShowcaseTree: vi.fn(),
  renameCategory: vi.fn(),
  renameCollection: vi.fn(),
  renameShowcase: vi.fn(),
  reorderCollections: vi.fn(),
  reorderShowcases: vi.fn(),
  reorderNodes: vi.fn(),
  replaceCatalogEntryWithNote: vi.fn(),
  updateCatalogEntry: vi.fn(),
  updateNode: vi.fn(),
}));

vi.mock("./components/NotesTable", () => ({
  NotesTable: () => <div>Banknotes screen</div>,
}));

vi.mock("./components/CollectionScreen", () => ({
  CollectionScreen: () => <div>Collection screen</div>,
}));

vi.mock("./components/ImportScreen", () => ({
  ImportScreen: () => <div>Import and export screen</div>,
}));

vi.mock("./components/NoteEditForm", () => ({
  NoteEditForm: () => <div>Note editor screen</div>,
}));

import { ShellContent } from "./App";
import {
  createCatalogEntry,
  createShowcaseNode,
  getCategories,
  getCollections,
  getHealth,
  getAllNotes,
  getShowcases,
  getShowcaseTree,
} from "./lib/api";
import { CollectionsProvider } from "./lib/collections";
import { ShowcasesProvider } from "./lib/showcases";
import { SHOWCASE_ROUTES } from "./lib/routes";
import type { Note, ShowcaseNode } from "./types/domain";
import {
  makeCollection,
  makeNote,
  makeShowcase,
  makeShowcaseNode,
} from "./test/fixtures";

const note = function note(overrides: Partial<Note>): Note {
    return makeNote({
      id: 0,
      denomination: "1 leu",
      issue_date: "1917",
      catalog_number: "22",
      ...overrides,
    });
  },
  categoryNode = function categoryNode(
    children: ShowcaseNode[] = [],
  ): ShowcaseNode {
    return makeShowcaseNode({
      id: 10,
      node_type: "category",
      name: "Summer",
      category_id: 1,
      children,
    });
  },
  renderAt = function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <CollectionsProvider>
          <ShowcasesProvider>
            <ShellContent />
          </ShowcasesProvider>
        </CollectionsProvider>
      </MemoryRouter>,
    );
  },
  openAddDialog = async function openAddDialog() {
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
      return { user, dialog };
    }
  },
  NOTE_A_ID = 101,
  NOTE_B_ID = 102,
  NOTE_C_ID = 103,
  NOTE_D_ID = 104,
  NOTE_E_ID = 105,
  NOTE_A = note({
    id: NOTE_A_ID,
    issue_date: "1917",
    catalog_number: "22",
  }),
  NOTE_B = note({
    id: NOTE_B_ID,
    issue_date: "1920",
    catalog_number: "22a",
  }),
  NOTE_C = note({
    id: NOTE_C_ID,
    denomination: "2 lei",
    issue_date: "1920",
    catalog_number: "220",
  }),
  NOTE_D = note({
    id: NOTE_D_ID,
    denomination: "100 lei",
    issue_date: "1943",
    catalog_number: "500",
  }),
  NOTE_E = note({
    id: NOTE_E_ID,
    denomination: "5 lei",
    issue_date: "1950",
    catalog_number: "M1",
  });

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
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
    showcase_id: 1,
    nodes: [categoryNode()],
  });
  vi.mocked(getAllNotes).mockImplementation(async (collections) => ({
    notes: collections.flatMap((collection) =>
      (collection.id === 1 ? [NOTE_A, NOTE_B, NOTE_C] : [NOTE_D, NOTE_E]).map(
        (entry) => ({
          ...entry,
          collection_id: collection.id,
          collection_name: collection.name,
          collection_order: collection.id,
        }),
      ),
    ),
  }));
  vi.mocked(createShowcaseNode).mockResolvedValue({ nodes: [] });
});

describe("the merged add dialog", () => {
  test("lists notes across collections and keeps the catalog family rule", async () => {
    expect.hasAssertions();

    const { user, dialog } = await openAddDialog();

    expect(await screen.findByText("1 leu · 1917")).toBeInTheDocument();
    expect(screen.getByText("100 lei · 1943")).toBeInTheDocument();

    await user.type(
      within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
      "22{Enter}",
    );

    expect(screen.getByText("1 leu · 1917")).toBeInTheDocument();
    expect(screen.getByText("1 leu · 1920")).toBeInTheDocument();
    expect(screen.queryByText("2 lei · 1920")).not.toBeInTheDocument();
    expect(screen.queryByText("100 lei · 1943")).not.toBeInTheDocument();
  });

  test("a letter catalog filter finds letter-prefixed numbers", async () => {
    expect.hasAssertions();

    const { user, dialog } = await openAddDialog();

    await user.type(
      within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
      "M{Enter}",
    );

    expect(screen.getByText("5 lei · 1950")).toBeInTheDocument();
    expect(screen.queryByText("100 lei · 1943")).not.toBeInTheDocument();
    expect(screen.queryByText("1 leu · 1917")).not.toBeInTheDocument();
  });

  test("selections accumulate across filters, then Add selected writes at once", async () => {
    expect.hasAssertions();

    vi.mocked(createShowcaseNode).mockResolvedValue({
      nodes: [
        makeShowcaseNode({ id: 201, note_id: NOTE_A_ID, note: NOTE_A }),
        makeShowcaseNode({ id: 202, note_id: NOTE_B_ID, note: NOTE_B }),
        makeShowcaseNode({ id: 203, note_id: NOTE_C_ID, note: NOTE_C }),
      ],
    });

    const { user, dialog } = await openAddDialog(),
      filter = within(dialog).getByRole("searchbox", {
        name: "Filter Catalog",
      });

    await user.type(filter, "22{Enter}");
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "Select all visible notes",
      }),
    );

    await user.type(filter, "220{Enter}");
    await user.click(
      within(dialog).getByRole("checkbox", { name: /2 lei · 1920/ }),
    );

    await user.click(
      within(dialog).getByRole("button", { name: "Add selected (3)" }),
    );

    await waitFor(() => {
      expect(createShowcaseNode).toHaveBeenCalledWith(1, {
        type: "notes",
        parent_id: 10,
        note_ids: [NOTE_A_ID, NOTE_B_ID, NOTE_C_ID],
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    expect(
      await screen.findByRole("button", { name: "Pick 22 · 1917 · 1 leu" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All (3)" })).toBeInTheDocument();
  });

  test("Deselect all removes only the currently filtered picks", async () => {
    expect.hasAssertions();

    vi.mocked(createShowcaseNode).mockResolvedValue({
      nodes: [
        makeShowcaseNode({ id: 201, note_id: NOTE_A_ID, note: NOTE_A }),
        makeShowcaseNode({ id: 202, note_id: NOTE_B_ID, note: NOTE_B }),
      ],
    });

    const { user, dialog } = await openAddDialog(),
      filter = within(dialog).getByRole("searchbox", {
        name: "Filter Catalog",
      });

    await user.type(filter, "22{Enter}");
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "Select all visible notes",
      }),
    );

    await user.type(filter, "220{Enter}");
    await user.click(
      within(dialog).getByRole("checkbox", { name: /2 lei · 1920/ }),
    );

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
        type: "notes",
        parent_id: 10,
        note_ids: [NOTE_A_ID, NOTE_B_ID],
      });
    });
  });

  test("the Placeholder tab creates planned placeholders with no note", async () => {
    expect.hasAssertions();

    vi.mocked(createCatalogEntry).mockResolvedValue({
      node: makeShowcaseNode({
        id: 301,
        node_type: "catalog_entry",
        entry: {
          catalog_number: "500",
          denomination: "",
          issue_date: "",
          source: "",
          notes: "",
        },
      }),
    });

    const { user, dialog } = await openAddDialog();
    await user.click(within(dialog).getByRole("tab", { name: "Placeholder" }));
    await user.type(within(dialog).getByLabelText("Catalog numbers"), "500");
    await user.click(
      within(dialog).getByRole("button", { name: "Add 1 placeholder" }),
    );

    await waitFor(() => {
      expect(createCatalogEntry).toHaveBeenCalledWith(1, {
        parentId: 10,
        entry: {
          catalog_number: "500",
          denomination: "",
          issue_date: "",
          source: "",
          notes: "",
        },
      });
    });

    expect(
      await screen.findByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
    ).toBeInTheDocument();
  });
});

describe("per-item add actions", () => {
  const CASES = [
    { action: "Add note after", tab: "Notes" },
    { action: "Add placeholder after", tab: "Placeholder" },
    { action: "Add grouping after", tab: "Grouping" },
  ];

  let openItemMenu = async function openItemMenu() {
    const user = userEvent.setup();
    vi.mocked(getShowcaseTree).mockResolvedValue({
      showcase_id: 1,
      nodes: [
        categoryNode([
          makeShowcaseNode({ id: 40, note_id: NOTE_A_ID, note: NOTE_A }),
        ]),
      ],
    });

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await user.click(
      await screen.findByRole("button", { name: /Actions for 1 leu/ }),
    );
    return user;
  };

  test("orders the add actions notes, placeholder, then grouping", async () => {
    expect.hasAssertions();

    await openItemMenu();

    const labels = within(await screen.findByRole("menu"))
      .getAllByRole("menuitem")
      .map((item) => item.textContent)
      .filter((label) => label.startsWith("Add "));

    expect(labels).toEqual([
      "Add note after",
      "Add placeholder after",
      "Add grouping after",
    ]);
  });

  test.each(CASES)(
    "$action opens the dialog on the $tab tab",
    async ({ action, tab }) => {
      expect.hasAssertions();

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
    },
  );
});

describe("the add dialog's focus", () => {
  test("opening the dialog moves focus to the filter", async () => {
    expect.hasAssertions();

    const { dialog } = await openAddDialog();

    expect(
      within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
    ).toHaveFocus();
  });
});

describe("a note already in the node", () => {
  test("shows added and its checkbox is disabled", async () => {
    expect.hasAssertions();

    vi.mocked(getShowcaseTree).mockResolvedValue({
      showcase_id: 1,
      nodes: [
        categoryNode([
          makeShowcaseNode({ id: 40, note_id: NOTE_A_ID, note: NOTE_A }),
        ]),
      ],
    });

    const { dialog } = await openAddDialog(),
      checkbox = within(dialog).getByRole("checkbox", {
        name: /1 leu · 1917/,
      });

    expect(checkbox).toBeDisabled();
    expect(within(dialog).getByText("Added")).toBeInTheDocument();
  });
});
