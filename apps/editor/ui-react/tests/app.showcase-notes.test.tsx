import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import type { JSX } from "react";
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

const { openAddDialog, setupTest } = showcaseNotesSupport;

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
});
