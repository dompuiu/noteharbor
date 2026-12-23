import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import showcaseNotesSupport from "./app.showcase-notes.support";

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
    NOTE_A,
    NOTE_A_ID,
    NOTE_B,
    NOTE_B_ID,
    NOTE_C,
    NOTE_C_ID,
    filterAndPickNotes,
    openAddDialog,
    setupTest,
  } = showcaseNotesSupport,
  { createCatalogEntry, createShowcaseNode } = apiModule,
  { makeShowcaseNode } = fixturesModule;

describe("the merged add dialog", () => {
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
