import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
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
    categoryNode,
    openAddDialog,
    openItemMenu,
    setupTest,
  } = showcaseNotesSupport,
  { getShowcaseTree } = apiModule,
  { makeShowcaseNode } = fixturesModule;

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
