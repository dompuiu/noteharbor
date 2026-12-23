import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";

var {
    createShowcaseNode,
    deleteNode,
    duplicateNode,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    updateNode,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule;

// The showcase grouping tests render the real shell (sidebar + routes) with the
// Web API mocked. The drill, the grouping card, and the derived/manual cover are
// Observed through the route, not through a component's internals.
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
      getAllNotes: vi.fn(() => ({ notes: [] })),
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

const TOP_NOTE_NODE_ID = 11,
  DEEP_NOTE_NODE_ID = 12,
  SUB_GROUPING_NODE_ID = 20,
  PROOFS_GROUPING_NODE_ID = 41,
  DERIVED_NOTE = makeNote({
    denomination: "1",
    id: 100,
    images: [
      makeImage({
        localPath: "/api/images/notes/100/front-thumbnail.jpg",
        type: "front",
        variant: "thumbnail",
      }),
    ],
    issue_date: "2020",
    updated_at: "2024-05-01",
  }),
  MANUAL_NOTE = makeNote({
    denomination: "5",
    id: 200,
    images: [
      makeImage({
        localPath: "/api/images/notes/200/front-thumbnail.jpg",
        type: "front",
        variant: "thumbnail",
      }),
    ],
    issue_date: "1990",
    updated_at: "2024-06-01",
  }),
  requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  noteNode = function noteNode(id: number): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: DERIVED_NOTE,
      note_id: DERIVED_NOTE.id,
    });
  },
  groupingNode = function groupingNode({
    id,
    name,
    children = [],
    coverNote,
  }: {
    readonly id: number;
    readonly name: string;
    readonly children?: readonly DomainTypes.ShowcaseNode[];
    readonly coverNote?: DomainTypes.Note;
  }): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      cover_note: coverNote,
      cover_note_id: coverNote?.id,
      id,
      name,
      node_type: "grouping",
      parent_node_id: 10,
    });
  },
  // A category placement "Summer" holding a "Sub" grouping. The grouping has a
  // Note member (which fixes its derived cover) and a deeper "Deep" grouping
  // That also holds a note so drill navigation can reach it in view mode (empty
  // Groupings stay hidden there).
  summerTree = function summerTree({
    coverNote,
  }: { readonly coverNote?: DomainTypes.Note } = {}): DomainTypes.ShowcaseNode {
    const sub = groupingNode({
      children: [
        noteNode(TOP_NOTE_NODE_ID),
        groupingNode({
          children: [noteNode(DEEP_NOTE_NODE_ID)],
          id: 30,
          name: "Deep",
        }),
      ],
      coverNote,
      id: 20,
      name: "Sub",
    });

    return makeShowcaseNode({
      category_id: 1,
      children: [sub],
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  ShowcaseShellContent = function ShowcaseShellContent(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <>
        <output data-testid="pathname">{location.pathname}</output>
        <output data-testid="search">{location.search}</output>
      </>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <ShowcaseShellContent />
      </MemoryRouter>,
    );
  },
  currentSearch = function currentSearch(): string {
    return screen.getByTestId("search").textContent;
  },
  groupingCard = function groupingCard(name: string): HTMLElement {
    return screen.getByRole("button", { name: `Open grouping ${name}` });
  },
  // A category placement "Winter" holding a "Proofs" grouping with a nested
  // Grouping, so the destination picker has three path-labelled choices.
  winterTree = function winterTree(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 2,
      children: [
        groupingNode({
          children: [groupingNode({ id: 42, name: "Nested" })],
          id: 41,
          name: "Proofs",
        }),
      ],
      id: 40,
      name: "Winter",
      node_type: "category",
    });
  },
  twoShowcases = function twoShowcases(): {
    showcases: DomainTypes.Showcase[];
  } {
    return {
      showcases: [
        makeShowcase({
          category_ids: [1],
          entry_count: 3,
          id: 1,
          name: "My showcase",
        }),
        makeShowcase({
          category_ids: [2],
          entry_count: 1,
          id: 2,
          name: "Target",
        }),
      ],
    };
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(duplicateNode).mockReset();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [summerTree()],
      showcase_id: 1,
    });
    vi.mocked(deleteNode).mockResolvedValue({
      node: makeShowcaseNode({ id: 20 }),
    });
  },
  renderShowcaseAtOne = function renderShowcaseAtOne(): void {
    renderAt(SHOWCASE_ROUTES.showcase(1));
  },
  openSubAndExpectDrilledLevel =
    async function openSubAndExpectDrilledLevel(): Promise<HTMLElement> {
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      await expect(
        screen.findByRole("button", { name: "Open grouping Deep" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Open grouping Sub" }),
      ).not.toBeInTheDocument();

      return screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
    },
  renderAndDrillIntoSub =
    async function renderAndDrillIntoSub(): Promise<HTMLElement> {
      renderShowcaseAtOne();

      const breadcrumb = await openSubAndExpectDrilledLevel();

      expect(within(breadcrumb).getByText("My showcase")).toBeInTheDocument();
      expect(within(breadcrumb).getByText("Summer")).toBeInTheDocument();
      expect(within(breadcrumb).getByText("Sub")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Up" }),
      ).not.toBeInTheDocument();

      return breadcrumb;
    },
  openAddGroupingDialog = async function openAddGroupingDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: "Add a note or placeholder" }),
    );

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("tab", { name: "Grouping" }));
    return dialog;
  },
  fillAndAddGrouping = async function fillAndAddGrouping(
    user: UserEvent,
    dialog: LockedHTMLElement,
    name: string,
  ): Promise<void> {
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Grouping name",
      ),
      name,
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Add grouping",
      }),
    );
  },
  renameGroupingTo = async function renameGroupingTo(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for Sub" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Rename grouping…" }),
    );

    const input = screen.getByLabelText("Name");

    await user.clear(input);
    await user.type(input, name);
    await user.click(screen.getByRole("button", { name: "Save name" }));
  },
  removeGroupingViaMenu = async function removeGroupingViaMenu(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for Sub" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Remove grouping…" }),
    );

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
  },
  mockDuplicateShowcaseTrees = function mockDuplicateShowcaseTrees(): void {
    vi.mocked(getShowcases).mockResolvedValue(twoShowcases());
    vi.mocked(getShowcaseTree).mockImplementation(async (id) => {
      await Promise.resolve();
      if (id === 1) {
        return { nodes: [summerTree()], showcase_id: 1 };
      }
      return { nodes: [winterTree()], showcase_id: 2 };
    });
  },
  openDuplicateDialog = async function openDuplicateDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(screen.getByRole("button", { name: "Actions for Sub" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
    );
    return screen.findByRole("dialog");
  },
  expectDuplicateDialogTargets = async function expectDuplicateDialogTargets(
    dialog: LockedHTMLElement,
  ): Promise<void> {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("heading", {
        name: "Duplicate “Sub”",
      }),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
        name: /Target/,
      }),
    ).toBeChecked();
    // The first container in the loaded tree is preselected.
    await expect(
      within(domTypeGuards.requireHTMLElement(dialog)).findByRole("radio", {
        name: "Winter",
      }),
    ).resolves.toBeChecked();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
        name: "Winter › Proofs › Nested",
      }),
    ).toBeInTheDocument();
  },
  selectProofsAndConfirmDuplicate =
    async function selectProofsAndConfirmDuplicate(
      user: UserEvent,
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await user.click(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
          name: "Winter › Proofs",
        }),
      );
      await user.click(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Duplicate",
        }),
      );
    },
  expectDuplicateCompleted =
    async function expectDuplicateCompleted(): Promise<void> {
      await waitFor(() => {
        expect(duplicateNode).toHaveBeenCalledWith(
          SUB_GROUPING_NODE_ID,
          2,
          PROOFS_GROUPING_NODE_ID,
        );
      });

      await expect(
        screen.findByText("Duplicated Sub to Target"),
      ).resolves.toBeInTheDocument();

      await waitFor(() => {
        expect(getShowcases).toHaveBeenCalledTimes(2);
      });

      // A grouping copy never touches the category pool.
      expect(getCategories).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      // Closing returns focus to the menu trigger that opened the dialog.
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Actions for Sub" }),
        ).toHaveFocus();
      });
    },
  mockEmptyTargetShowcaseTrees = function mockEmptyTargetShowcaseTrees(): void {
    vi.mocked(getShowcases).mockResolvedValue(twoShowcases());
    vi.mocked(getShowcaseTree).mockImplementation(async (id) => {
      await Promise.resolve();
      if (id === 1) {
        return { nodes: [summerTree()], showcase_id: 1 };
      }
      return { nodes: [], showcase_id: 2 };
    });
  },
  expectDuplicateHasNowhereToLand =
    async function expectDuplicateHasNowhereToLand(
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByText(
          "This showcase has no category or grouping to hold the copy.",
        ),
      ).resolves.toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Duplicate",
        }),
      ).toBeDisabled();
    },
  mockRetryingShowcaseTree = function mockRetryingShowcaseTree(): void {
    let isFailed = false;

    vi.mocked(getShowcases).mockResolvedValue(twoShowcases());
    vi.mocked(getShowcaseTree).mockImplementation(async (id) => {
      await Promise.resolve();
      if (id === 1) {
        return { nodes: [summerTree()], showcase_id: 1 };
      }

      if (!isFailed) {
        isFailed = true;
        throw new Error("Tree unavailable.");
      }

      return { nodes: [winterTree()], showcase_id: 2 };
    });
  },
  expectRetryLoadsDuplicateTree = async function expectRetryLoadsDuplicateTree(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await expect(
      within(domTypeGuards.requireHTMLElement(dialog)).findByRole("alert"),
    ).resolves.toHaveTextContent("Tree unavailable.");

    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Try again",
      }),
    );

    await expect(
      within(domTypeGuards.requireHTMLElement(dialog)).findByRole("radio", {
        name: "Winter",
      }),
    ).resolves.toBeChecked();
  },
  expectRefusedDuplicateKeepsDialogOpen =
    async function expectRefusedDuplicateKeepsDialogOpen(
      user: UserEvent,
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await within(domTypeGuards.requireHTMLElement(dialog)).findByRole(
        "radio",
        { name: "Winter" },
      );
      await user.click(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Duplicate",
        }),
      );

      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByRole("alert"),
      ).resolves.toHaveTextContent(
        "The destination parent is not in the target showcase.",
      );
    };

describe("grouping drill navigation", () => {
  test("categories expand inline but groupings still drill", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(groupingCard("Sub")).toBeInTheDocument();
      // Sub's own children stay hidden until Sub is opened.
      expect(
        screen.queryByRole("button", { name: "Open grouping Deep" }),
      ).not.toBeInTheDocument();
    });
  });

  test("the expanded root shows its grouping cards", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(groupingCard("Sub")).toBeInTheDocument();
    });
  });

  test("a grouping merges its reorder chrome into one folio header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const card = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        cell = requireElement(
          card.closest<HTMLElement>(".showcase-reorder-cell"),
        ),
        header = requireElement(
          cell.querySelector<HTMLElement>(".showcase-grouping-head"),
        );

      expect(cell.querySelector(".showcase-reorder-bar")).toBeNull();
      expect(header).toHaveTextContent("Sub");
      expect(cell.querySelector(".showcase-reorder-handle")).not.toBeNull();
      expect(
        within(header).queryByRole("button", { name: "Actions for Sub" }),
      ).not.toBeInTheDocument();
      expect(
        within(cell).getByRole("button", { name: "Actions for Sub" }),
      ).toBeInTheDocument();
    });
  });

  test("a grouping footer carries the contents while the header carries only the name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const card = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        cell = requireElement(
          card.closest<HTMLElement>(".showcase-reorder-cell"),
        ),
        header = requireElement(
          cell.querySelector<HTMLElement>(".showcase-grouping-head"),
        );

      // The footer carries the contents; the header carries only the name.
      expect(within(cell).getByText("1 note · 1 grouping")).toBeInTheDocument();
      expect(header).not.toHaveTextContent(/1 note/);
    });
  });

  test("clicking a grouping drills in; the breadcrumb goes back", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const breadcrumb = await renderAndDrillIntoSub();

      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(groupingCard("Sub")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Open grouping Deep" }),
      ).not.toBeInTheDocument();
    });
  });

  test("the category segment is plain text and never navigates", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      const breadcrumb = await screen.findByRole("navigation", {
        name: "Showcase breadcrumb",
      });

      // The category has no level of its own, so it renders as text, not a
      // Control — clicking it must not leave the grouping.
      expect(
        within(breadcrumb).queryByRole("button", { name: "Summer" }),
      ).not.toBeInTheDocument();
      expect(within(breadcrumb).getByText("Summer").tagName).toBe("SPAN");
    });
  });

  test("the breadcrumb jumps straight to an ancestor grouping level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Deep" }),
      );

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("Sub"));

      await expect(
        screen.findByRole("button", { name: "Open grouping Deep" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("the showcase breadcrumb returns to the top level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("a retired edit URL redirects to the view and keeps the drill", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      expect(groupingCard("Deep")).toBeInTheDocument();
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        SHOWCASE_ROUTES.showcase(1),
      );

      await waitFor(() => {
        expect(currentSearch()).toBe("?node=20");
      });
    });
  });
});

describe("grouping cover", () => {
  test("a grouping card shows the first note beneath it as its cover", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const groupButton = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        image = groupButton.querySelector("img");

      expect(image).toHaveAttribute(
        "src",
        "/api/images/notes/100/front-thumbnail.jpg?v=2024-05-01",
      );
    });
  });

  test("the manual cover wins over the derived note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [summerTree({ coverNote: MANUAL_NOTE })],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const groupButton = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        image = groupButton.querySelector("img");

      expect(image).toHaveAttribute(
        "src",
        "/api/images/notes/200/front-thumbnail.jpg?v=2024-06-01",
      );
    });
  });

  test("an empty grouping shows its name and a placeholder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const emptyGrouping = groupingNode({ id: 20, name: "Sub" });
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [noteNode(TOP_NOTE_NODE_ID), emptyGrouping],
          },
        ],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const card = await screen.findByRole("button", {
          name: "Open grouping Sub",
        });

        expect(card.querySelector("img")).toBeNull();
        expect(card).toHaveTextContent("Sub");
      }
    });
  });

  test("an empty grouping stays visible in the one view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const emptyGrouping = groupingNode({ id: 20, name: "Sub" });
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [noteNode(TOP_NOTE_NODE_ID), emptyGrouping],
          },
        ],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("heading", { name: "Summer" });

      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
    });
  });

  test("an empty nested grouping stays visible on its drilled level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [
              {
                ...groupingNode({ id: 20, name: "Sub" }),
                children: [
                  noteNode(TOP_NOTE_NODE_ID),
                  groupingNode({ id: 30, name: "Deep" }),
                ],
              },
            ],
          },
        ],
        showcase_id: 1,
      });
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

      await expect(
        screen.findByRole("button", { name: "2020 · 1" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Open grouping Deep" }),
      ).toBeInTheDocument();
    });
  });

  test("a grouping holding only empty groupings stays visible", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const nestedEmpty = groupingNode({
          children: [groupingNode({ id: 31, name: "Deeper" })],
          id: 30,
          name: "Deep",
        }),
        parent = groupingNode({
          children: [nestedEmpty],
          id: 20,
          name: "Sub",
        });
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [noteNode(TOP_NOTE_NODE_ID), parent],
          },
        ],
        showcase_id: 1,
      });

      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("heading", { name: "Summer" });

      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "2020 · 1" }),
      ).toBeInTheDocument();
    });
  });
});

describe("editing groupings on the canvas", () => {
  test("creating a grouping from the add dialog writes immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(createShowcaseNode).mockResolvedValue({
        node: groupingNode({ id: 40, name: "New group" }),
      });
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openAddGroupingDialog(user);

        await fillAndAddGrouping(user, dialog, "New group");

        await waitFor(() => {
          expect(createShowcaseNode).toHaveBeenCalledWith(1, {
            name: "New group",
            parent_id: 10,
            type: "grouping",
          });
        });

        expect(groupingCard("New group")).toBeInTheDocument();
      }
    });
  });

  test("renaming a grouping writes immediately from its menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(updateNode).mockResolvedValue({
        node: groupingNode({ id: 20, name: "Renamed" }),
      });
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });
      await renameGroupingTo(user, "Renamed");

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
          name: "Renamed",
        });
      });

      expect(groupingCard("Renamed")).toBeInTheDocument();
    });
  });

  test("removing a grouping confirms and deletes immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });
      await removeGroupingViaMenu(user);

      await waitFor(() => {
        expect(deleteNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID);
      });

      expect(
        screen.queryByRole("button", { name: "Open grouping Sub" }),
      ).not.toBeInTheDocument();
    });
  });

  test("drills one level at a time and never renders grandchildren inline", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });

      // Sub's own child note and the deeper grouping are not on the Summer level.
      expect(
        screen.queryByRole("button", { name: "2020 · 1" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Open grouping Deep" }),
      ).not.toBeInTheDocument();

      await userEvent.click(groupingCard("Sub"));

      await expect(
        screen.findByRole("button", { name: "2020 · 1" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Open grouping Deep" }),
      ).toBeInTheDocument();
    });
  });
});

describe("setting a grouping cover from the canvas", () => {
  test("the note menu makes a note the grouping's cover immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(updateNode).mockResolvedValue({
        node: groupingNode({ coverNote: DERIVED_NOTE, id: 20, name: "Sub" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });
      await user.click(groupingCard("Sub"));

      await user.click(
        screen.getByRole("button", { name: "Actions for 1 2020" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Make this the cover" }),
      );

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
          cover_note_id: 100,
        });
      });
    });
  });

  test("the grouping menu clears a manual cover immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [summerTree({ coverNote: MANUAL_NOTE })],
        showcase_id: 1,
      });
      vi.mocked(updateNode).mockResolvedValue({
        node: groupingNode({ coverNote: undefined, id: 20, name: "Sub" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await user.click(
        await screen.findByRole("button", { name: "Actions for Sub" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Clear the cover" }),
      );

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
          cover_note_id: undefined,
        });
      });
    });
  });
});

describe("duplicating a grouping into another showcase", () => {
  test("the duplicate item is disabled when there is no other showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });

      await user.click(screen.getByRole("button", { name: "Actions for Sub" }));

      expect(
        screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
      ).toBeDisabled();
    });
  });

  test("picks a target and parent, then confirms with a toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockDuplicateShowcaseTrees();
      vi.mocked(duplicateNode).mockResolvedValue({
        node: groupingNode({ id: 90, name: "Sub" }),
      });
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectDuplicateDialogTargets(dialog);
        await selectProofsAndConfirmDuplicate(user, dialog);
        await expectDuplicateCompleted();
      }
    });
  });

  test("explains a target with nowhere to put the copy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockEmptyTargetShowcaseTrees();
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectDuplicateHasNowhereToLand(dialog);
      }
    });
  });

  test("a failed tree load shows an error that can be retried", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockRetryingShowcaseTree();
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectRetryLoadsDuplicateTree(user, dialog);
      }
    });
  });

  test("a refused duplicate keeps the dialog open and shows the message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockDuplicateShowcaseTrees();
      vi.mocked(duplicateNode).mockRejectedValue(
        new Error("The destination parent is not in the target showcase."),
      );
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectRefusedDuplicateKeepsDialogOpen(user, dialog);

        expect(screen.getByRole("dialog")).toBeInTheDocument();
      }
    });
  });
});
