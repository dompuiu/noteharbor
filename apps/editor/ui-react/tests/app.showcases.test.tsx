import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import showcasesSupportModule from "./app.showcases.support";
import userEvent from "@testing-library/user-event";

// The showcase shell tests render the real sidebar and routes with the web API
// Mocked. A showcase is one always-editable view now, so these tests cover the
// Header actions, immediate creation, and deletion rather than the retired
// Draft canvas.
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
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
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

const { createShowcase, getShowcaseTree } = apiModule,
  { makeNote, makeShowcaseNode } = fixturesModule,
  {
    CATALOG_ROUTES,
    CREATED_SHOWCASE_ID,
    SHOWCASE_ROUTES,
    currentPath,
    renderAt,
    setupTest,
  } = showcasesSupportModule;

describe("showcases sidebar section", () => {
  test("lists one item per showcase and a New showcase action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByRole("link", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Vienna" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "New showcase" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Showcases")).toBeInTheDocument();
    });
  });

  test("marks the open showcase as the current page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(2));

      const vienna = await screen.findByRole("link", { name: "Vienna" });

      expect(vienna).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("link", { name: "Summer" })).not.toHaveAttribute(
        "aria-current",
      );
    });
  });
});

describe("creating a showcase", () => {
  test("new showcase posts immediately and opens the one editable view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(CATALOG_ROUTES.collection(1));

      await user.click(
        await screen.findByRole("button", { name: "New showcase" }),
      );

      await waitFor(() => {
        expect(createShowcase).toHaveBeenCalledTimes(1);
      });
      await waitFor(() => {
        expect(currentPath()).toBe(
          SHOWCASE_ROUTES.showcase(CREATED_SHOWCASE_ID),
        );
      });

      await expect(
        screen.findByRole("link", { name: "Showcase" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Rename showcase: Showcase" }),
      ).toBeInTheDocument();
    });
  });
});

describe("showcase view", () => {
  test("renders the empty-showcase message and create-category tile", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByText("This showcase is empty."),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "New category" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Rename showcase: Summer" }),
      ).toBeInTheDocument();
    });
  });

  test("the retired edit route redirects to the same always-editable view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcaseEdit(1)}?node=20`);

      await waitFor(() => {
        expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(1));
      });

      await expect(
        screen.findByRole("button", { name: "Rename showcase: Summer" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Save" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Edit" }),
      ).not.toBeInTheDocument();
    });
  });

  test("the toolbar counts the notes in the loaded tree", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const firstNote = makeNote({
          denomination: "1",
          id: 100,
          issue_date: "1917",
        }),
        secondNote = makeNote({
          denomination: "5",
          id: 101,
          issue_date: "1920",
        });
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          makeShowcaseNode({
            category_id: 1,
            children: [
              makeShowcaseNode({
                children: [],
                cover_note: undefined,
                id: 40,
                name: undefined,
                node_type: "note",
                note: firstNote,
                note_id: 100,
                parent_node_id: 10,
              }),
              makeShowcaseNode({
                children: [],
                cover_note: undefined,
                id: 41,
                name: undefined,
                node_type: "note",
                note: secondNote,
                note_id: 101,
                parent_node_id: 10,
              }),
            ],
            cover_note: undefined,
            cover_note_id: undefined,
            id: 10,
            name: "Summer",
            node_type: "category",
            note: undefined,
            note_id: undefined,
            parent_node_id: undefined,
            position: 1,
          }),
        ],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("button", { name: "All (2)" }),
      ).resolves.toBeInTheDocument();
    });
  });
});
