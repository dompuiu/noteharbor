import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";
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

const { CATALOG_ROUTES, SHOWCASE_ROUTES } = routesModule,
  {
    createShowcase,
    deleteShowcase,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    renameShowcase,
  } = apiModule,
  { makeCollection, makeNote, makeShowcase, makeShowcaseNode } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  CREATED_SHOWCASE_ID = 9,
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  ShowcaseProviders = function ShowcaseProviders({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>{children}</ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <ShowcaseProviders>
          <ShellContent />
        </ShowcaseProviders>
      </MemoryRouter>,
    );
  },
  currentPath = function currentPath(): string {
    return screen.getByTestId("pathname").textContent;
  },
  openRenameForm = async function openRenameForm(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    await screen.findByRole("link", { name: "Summer" });
    await user.click(
      screen.getByRole("button", { name: "Rename showcase: Summer" }),
    );
    return screen.getByLabelText("Showcase name");
  },
  fillShowcaseName = async function fillShowcaseName(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
  ): Promise<HTMLElement> {
    const field = await openRenameForm(user);
    await user.clear(field);
    await user.type(field, value);
    return field;
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 1, name: "Summer" }),
        makeShowcase({ id: 2, name: "Vienna" }),
      ],
    });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [],
      showcase_id: 1,
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(createShowcase).mockResolvedValue({
      showcase: makeShowcase({ id: CREATED_SHOWCASE_ID, name: "Showcase" }),
    });
  },
  openDeleteConfirmation = async function openDeleteConfirmation(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Showcase actions" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete showcase…" }),
    );
    return screen.findByRole("dialog");
  };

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

describe("renaming a showcase", () => {
  test("the title opens the rename form and Save updates the sidebar", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(renameShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1, name: "Winter" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await fillShowcaseName(user, "Winter");
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(renameShowcase).toHaveBeenCalledWith(1, "Winter");
      });

      await expect(
        screen.findByRole("link", { name: "Winter" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Summer" }),
      ).not.toBeInTheDocument();
    });
  });

  test("enter also saves the name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(renameShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1, name: "Spring" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await fillShowcaseName(user, "Spring{Enter}");

      await waitFor(() => {
        expect(renameShowcase).toHaveBeenCalledWith(1, "Spring");
      });
    });
  });

  test("cancel closes the form without renaming", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await fillShowcaseName(user, "Winter");
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(renameShowcase).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Rename showcase: Summer" }),
      ).toBeInTheDocument();
      expect(screen.queryByLabelText("Showcase name")).not.toBeInTheDocument();
    });
  });
});

describe("deleting a showcase", () => {
  test("confirms, deletes, and opens the next showcase in order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(deleteShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1 }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDeleteConfirmation(user);
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(deleteShowcase).toHaveBeenCalledWith(1);
      });
      await waitFor(() => {
        expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(2));
      });
    });
  });

  test("deleting the last remaining showcase goes to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getShowcases).mockResolvedValue({
        showcases: [makeShowcase({ id: 1, name: "Only" })],
      });
      vi.mocked(deleteShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1 }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDeleteConfirmation(user);
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });
    });
  });

  test("cancelling the confirmation keeps the showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDeleteConfirmation(user);
        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }

      expect(deleteShowcase).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("retired routes", () => {
  test("/portfolio/categories falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/portfolio/categories");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection screen"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("/portfolio/groupings falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/portfolio/groupings");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection screen"),
      ).resolves.toBeInTheDocument();
    });
  });
});
