import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import categoriesSupport from "./app.showcase-categories.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "@testing-library/react";

const { getShowcaseTree } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  { makeNote, makeShowcaseNode } = fixturesModule,
  { SUMMER_NODE, renderAt, setupTest } = categoriesSupport;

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
});
