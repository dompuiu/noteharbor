import { MemoryRouter, useLocation } from "react-router-dom";
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";
import userEvent from "@testing-library/user-event";

configure({ asyncUtilTimeout: 5000 });

// The keyboard tests drive the real shell (sidebar + routes) with the web API
// Mocked. A showcase is one editable view now, so the shortcuts only move focus,
// Open cards, and open the same merged Add dialog a click would.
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
      getAllNotes: vi.fn(),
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

vi.mock("../src/components/notes-table", () => {
  const returnValue = {
    default: () => <div>Banknotes screen</div>,
  };
  return returnValue;
});

vi.mock("../src/components/collection-screen", () => {
  const returnValue = {
    default: () => <div>Collection screen</div>,
  };
  return returnValue;
});

vi.mock("../src/components/import-screen", () => {
  const returnValue = {
    default: () => <div>Import and export screen</div>,
  };
  return returnValue;
});

vi.mock("../src/components/note-edit-form", () => {
  const returnValue = {
    default: () => <div>Note editor screen</div>,
  };
  return returnValue;
});

const {
    getAllNotes,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  NOTE_WITH_BACK_ID = 100,
  FIRST_CARD_NODE_ID = 400,
  SUB_CARD_NODE_ID = 410,
  DEEP_CARD_NODE_ID = 411,
  SUB_NOTE_ID = 300,
  DEEP_NOTE_ID = 301,
  MANY_NOTES_FIRST_NODE_ID = 500,
  MANY_NOTES_FIRST_NOTE_ID = 600,
  MANY_NOTES_COUNT = 12,
  GRID_COLUMN_COUNT = 3,
  DEFAULT_CARD_HEIGHT = 100,
  CARD_WIDTH = 200,
  VIEWPORT_HEIGHT = 250,
  PAGE_DOWN_CARD_INDEX = 6,
  FRONT = (id: number) => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/front.jpg`,
      type: "front",
      variant: "thumbnail",
    });
    return returnValue;
  },
  NOTE_WITH_BACK = makeNote({
    denomination: "1 leu",
    id: NOTE_WITH_BACK_ID,
    images: [
      FRONT(NOTE_WITH_BACK_ID),
      makeImage({
        localPath: "/api/images/notes/100/back.jpg",
        type: "back",
        variant: "thumbnail",
      }),
    ],
    issue_date: "1917",
  }),
  note = function note(
    id: number,
    { denomination, issue_date }: { denomination: string; issue_date: string },
  ): DomainTypes.Note {
    return makeNote({
      denomination,
      id,
      images: [FRONT(id)],
      issue_date,
      updated_at: `rev-${id}`,
    });
  },
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
    position = 1,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: 10,
      position,
    });
  },
  groupingNode = function groupingNode({
    id,
    name,
    children = [],
  }: {
    id: number;
    name: string;
    children?: DomainTypes.ShowcaseNode[];
  }): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name,
      node_type: "grouping",
      parent_node_id: 10,
      position: 2,
    });
  },
  categoryNode = function categoryNode({
    id,
    name,
    children = [],
    position = 1,
  }: {
    id: number;
    name: string;
    children?: DomainTypes.ShowcaseNode[];
    position?: number;
  }): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: id,
      children,
      id,
      name,
      node_type: "category",
      position,
    });
  },
  summerTree = function summerTree(): DomainTypes.ShowcaseNode[] {
    const subNote = note(SUB_NOTE_ID, {
        denomination: "10 lei",
        issue_date: "1930",
      }),
      subCard = noteNode(SUB_CARD_NODE_ID, subNote),
      deepNote = note(DEEP_NOTE_ID, {
        denomination: "20 lei",
        issue_date: "1940",
      }),
      deepCard = noteNode(DEEP_CARD_NODE_ID, deepNote);

    return [
      categoryNode({
        children: [
          noteNode(FIRST_CARD_NODE_ID, NOTE_WITH_BACK),
          groupingNode({
            children: [
              subCard,
              groupingNode({
                children: [deepCard],
                id: 30,
                name: "Deep",
              }),
            ],
            id: 20,
            name: "Sub",
          }),
        ],
        id: 10,
        name: "Summer",
      }),
      categoryNode({ children: [], id: 11, name: "Vienna", position: 2 }),
    ];
  },
  manyNotes = function manyNotes(count: number): DomainTypes.ShowcaseNode[] {
    return Array.from({ length: count }, (_, index) => {
      const returnValue = noteNode(
        MANY_NOTES_FIRST_NODE_ID + index,
        note(MANY_NOTES_FIRST_NOTE_ID + index, {
          denomination: "1 leu",
          issue_date: `1917 #${index + 1}`,
        }),
        index + 1,
      );
      return returnValue;
    });
  },
  renderAt = function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <ShowcaseRoot />
      </MemoryRouter>,
    );
  },
  LocationProbe = function LocationProbe() {
    const location = useLocation();
    return <span data-testid="search">{location.search}</span>;
  },
  ShowcaseRoot = function ShowcaseRoot() {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  search = function search() {
    return screen.getByTestId("search").textContent;
  },
  stubGridRects = function stubGridRects(
    cards: Element[],
    columns: number,
    { height = DEFAULT_CARD_HEIGHT }: { height?: number } = {},
  ) {
    for (const [index, card] of cards.entries()) {
      const row = Math.floor(index / columns),
        column = index % columns;
      card.getBoundingClientRect = () => {
        const returnValue = {
          // A fabricated DOM rect is narrowed to the browser's type below.
          bottom: row * height + height,
          height,
          left: column * CARD_WIDTH,
          right: column * CARD_WIDTH + CARD_WIDTH,
          toJSON: () => {},
          top: row * height,
          width: CARD_WIDTH,
          x: column * CARD_WIDTH,
          y: row * height,
        };
        return returnValue;
      };
    }
  },
  firstContentCards = async function firstContentCards() {
    const note = await screen.findByRole("button", { name: "1917 · 1 leu" }),
      sub = screen.getByRole("button", { name: "Open grouping Sub" });
    return { note, sub };
  },
  setupManyNotesView = async function setupManyNotesView() {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        categoryNode({
          children: manyNotes(MANY_NOTES_COUNT),
          id: 10,
          name: "Summer",
        }),
      ],
      showcase_id: 1,
    });
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findAllByRole("button", { name: /^1917 #\d+ · 1 leu$/ });
    const cards = [
      ...document.querySelectorAll(
        ".showcase-screen .showcase-card, .showcase-screen .showcase-ghost-add",
      ),
    ];
    stubGridRects(cards, GRID_COLUMN_COUNT, { height: DEFAULT_CARD_HEIGHT });
    Object.defineProperty(globalThis, "innerHeight", {
      configurable: true,
      value: VIEWPORT_HEIGHT,
    });
    return cards;
  },
  openPreviewWithKey = async function openPreviewWithKey(
    card: HTMLElement,
    keyChord: string,
  ): Promise<void> {
    act(() => card.focus());
    await userEvent.keyboard(keyChord);
    await waitFor(() => expect(search()).toBe("?preview=400%3Afront"));
  },
  openDeepGrouping = async function openDeepGrouping(): Promise<HTMLElement> {
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await userEvent.click(
      await screen.findByRole("button", { name: "Open grouping Sub" }),
    );
    const deep = await screen.findByRole("button", {
      name: "Open grouping Deep",
    });
    act(() => deep.focus());
    return deep;
  },
  openSummerAddDialog = async function openSummerAddDialog(
    note: HTMLElement,
  ): Promise<void> {
    act(() => note.focus());
    const summer = screen.getByRole("region", { name: "Category Summer" });
    await userEvent.click(
      within(summer).getByRole("button", {
        name: "Add a note or placeholder",
      }),
    );
    await screen.findByRole("dialog", { name: "Add to “Summer”" });
  },
  openShowcaseNameAndPressDown = async function openShowcaseNameAndPressDown(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Rename showcase: My showcase" }),
    );
    const field = await screen.findByLabelText("Showcase name");
    act(() => field.focus());
    fireEvent.keyDown(field, { key: "ArrowDown" });
  },
  openShowcaseRename = async function openShowcaseRename(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", {
        name: "Rename showcase: My showcase",
      }),
    );
    return await screen.findByLabelText("Showcase name");
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: summerTree(),
      showcase_id: 1,
    });
  };

describe("moving card focus", () => {
  test("the arrow keys walk the cards in grid order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note, sub } = await firstContentCards();

      fireEvent.keyDown(document.body, { key: "ArrowDown" });

      expect(note).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "ArrowDown" });

      expect(sub).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "ArrowUp" });

      expect(note).toHaveFocus();
    });
  });

  test("h/j/k/l move the focus like the arrow keys", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note, sub } = await firstContentCards();

      fireEvent.keyDown(document.body, { key: "j" });

      expect(note).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "l" });

      expect(sub).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "k" });

      expect(note).toHaveFocus();
    });
  });

  test("the Home and End keys focus the first card and the last add tile", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note } = await firstContentCards();

      fireEvent.keyDown(document.body, { key: "End" });

      expect(
        screen.getByRole("button", { name: "New category" }),
      ).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "Home" });

      expect(note).toHaveFocus();
    });
  });

  test("page down and page up move by a screen of rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const cards = await setupManyNotesView();
      act(() => (cards[0] as HTMLElement).focus());

      fireEvent.keyDown(document.body, { key: "PageDown" });

      expect(cards[PAGE_DOWN_CARD_INDEX]).toHaveFocus();

      fireEvent.keyDown(document.body, { key: "PageUp" });

      expect(cards[0]).toHaveFocus();
    });
  });
});

describe("opening the focused card", () => {
  test("enter opens a focused grouping card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const sub = await screen.findByRole("button", {
        name: "Open grouping Sub",
      });

      act(() => sub.focus());
      await userEvent.keyboard("{Enter}");

      await waitFor(() => expect(search()).toBe("?node=20"));
    });
  });

  test("the Enter and Space keys open the preview on a note card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const card = await screen.findByRole("button", { name: "1917 · 1 leu" });
      await openPreviewWithKey(card, "{Enter}");

      await expect(
        screen.findByRole("button", { name: "Close preview" }),
      ).resolves.toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "Close preview" }),
      );

      await waitFor(() => expect(search()).toBe(""));

      await openPreviewWithKey(card, " ");

      act(() => card.blur());
    });
  });
});

describe("escape and focus restoration", () => {
  test("escape clears the card focus, then goes up a level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const deep = await openDeepGrouping();
      fireEvent.keyDown(document.body, { key: "Escape" });

      expect(deep).not.toHaveFocus();
      expect(search()).toBe("?node=20");

      fireEvent.keyDown(document.body, { key: "Escape" });

      await waitFor(() => expect(search()).toBe(""));

      await expect(
        screen.findByRole("button", { name: "Open grouping Sub" }),
      ).resolves.toHaveFocus();
    });
  });

  test("the breadcrumb restores focus to the card you left", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );
      await screen.findByRole("button", { name: "1930 · 10 lei" });

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      await waitFor(() => {
        const returnValue = expect(
          screen.getByRole("button", { name: "Open grouping Sub" }),
        ).toHaveFocus();
        return returnValue;
      });
    });
  });
});

describe("keyboard add and menus", () => {
  test("a opens the merged add dialog after the focused card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const sub = await screen.findByRole("button", {
        name: "Open grouping Sub",
      });

      act(() => sub.focus());
      fireEvent.keyDown(document.body, { key: "a" });

      {
        const dialog = await screen.findByRole("dialog", {
          name: "Add to “Summer”",
        });

        expect(dialog).toHaveTextContent("after the chosen item");
      }
    });
  });

  test("an open dialog disables the card shortcuts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note } = await firstContentCards();
      await openSummerAddDialog(note);

      fireEvent.keyDown(document.body, { key: "ArrowDown" });

      // Focus stayed in the dialog; the grid did not move.
      expect(note).not.toHaveFocus();
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });

  test("/ focuses the picker's filter field inside the add dialog", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });

      const summer = screen.getByRole("region", { name: "Category Summer" });
      await userEvent.click(
        within(summer).getByRole("button", {
          name: "Add a note or placeholder",
        }),
      );
      {
        const dialog = await screen.findByRole("dialog", {
            name: "Add to “Summer”",
          }),
          done = within(dialog).getByRole("button", {
            name: "Close add dialog",
          });
        act(() => done.focus());

        fireEvent.keyDown(done, { key: "/" });

        expect(
          within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
        ).toHaveFocus();
      }
    });
  });

  test("the item menu opens by keyboard and returns focus to its trigger", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const trigger = await screen.findByRole("button", {
        name: "Actions for Sub",
      });

      act(() => trigger.focus());
      await userEvent.keyboard("{Enter}");
      {
        const menu = await screen.findByRole("menu", {
          name: "Actions for Sub",
        });

        expect(within(menu).getAllByRole("menuitem").length).toBeGreaterThan(0);
      }

      await userEvent.keyboard("{Escape}");

      expect(trigger).toHaveFocus();
    });
  });
});

describe("header focus", () => {
  test("down arrow in the showcase name moves focus to the first card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      {
        const first = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        });
        await openShowcaseNameAndPressDown(user);

        expect(first).toHaveFocus();
      }
    });
  });

  test("an unchanged name cancels without renaming the showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      {
        const field = await openShowcaseRename(user);

        expect(field).toHaveValue("My showcase");
      }

      await user.click(screen.getByRole("button", { name: "Save" }));

      await expect(
        screen.findByRole("button", {
          name: "Rename showcase: My showcase",
        }),
      ).resolves.toBeInTheDocument();
      expect(screen.queryByLabelText("Showcase name")).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "My showcase" }),
      ).toBeInTheDocument();
    });
  });
});
