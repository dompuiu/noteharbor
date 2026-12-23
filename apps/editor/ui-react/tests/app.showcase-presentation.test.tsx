import { BrowserRouter, MemoryRouter, useLocation } from "react-router-dom";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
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
import userEvent from "@testing-library/user-event";

var {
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
  { ShowcasesProvider } = showcasesModule;

// The read-only presentation tests drive the real shell (sidebar + routes) with
// The web API mocked. The other screens are stubbed so the assertions land on
// The browse canvas, not on their unrelated data loads.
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
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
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
  (): {
    default: ({
      noteId,
      selectedCollectionId,
      onCancel,
      onSaveSuccess,
    }: {
      readonly noteId?: number;
      readonly selectedCollectionId?: number;
      readonly onCancel?: () => void;
      readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
    }) => JSX.Element;
  } => {
    const returnValue = {
      default: ({
        noteId,
        selectedCollectionId,
        onCancel,
        onSaveSuccess,
      }: {
        readonly noteId?: number;
        readonly selectedCollectionId?: number;
        readonly onCancel?: () => void;
        readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
      }): JSX.Element => {
        const returnValue = (
          <div data-collection-id={selectedCollectionId} data-note-id={noteId}>
            Note editor screen
            <button type="button" onClick={onCancel}>
              Close
            </button>
            <button
              type="button"
              onClick={() => onSaveSuccess?.({ intent: "return", note: {} })}
            >
              Save and return
            </button>
          </div>
        );
        return returnValue;
      },
    };
    return returnValue;
  },
);

const required = function required<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("Expected element to be present");
    }
    return value;
  },
  shell = function shell(): JSX.Element {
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
        <span data-testid="pathname">{location.pathname}</span>
        <span data-testid="search">{location.search}</span>
        <span data-testid="hash">{location.hash}</span>
      </>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        {shell()}
      </MemoryRouter>,
    );
  },
  currentSearch = function currentSearch(): string {
    return screen.getByTestId("search").textContent;
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("hash").textContent;
  },
  NOTE_WITH_BACK_ID = 100,
  NOTE_FRONT_ONLY_ID = 200,
  SUB_NOTE_ID = 300,
  NOTE_WITH_BACK_NODE_ID = 400,
  SUB_NOTE_NODE_ID = 410,
  FRONT_ONLY_NODE_ID = 420,
  FRONT = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/front.jpg`,
      type: "front",
      variant: "thumbnail",
    });
    return returnValue;
  },
  BACK = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/back.jpg`,
      type: "back",
      variant: "thumbnail",
    });
    return returnValue;
  },
  note = function note(
    id: number,
    {
      denomination,
      issue_date,
      images,
    }: {
      readonly denomination: string;
      readonly issue_date: string;
      readonly images?: readonly DomainTypes.ImageRecord[];
    },
  ): DomainTypes.Note {
    return makeNote({
      collection_id: 1,
      denomination,
      id,
      images: images ?? [FRONT(id)],
      issue_date,
      updated_at: `rev-${id}`,
    });
  },
  NOTE_WITH_BACK = note(NOTE_WITH_BACK_ID, {
    denomination: "1 leu",
    images: [FRONT(NOTE_WITH_BACK_ID), BACK(NOTE_WITH_BACK_ID)],
    issue_date: "1917",
  }),
  NOTE_FRONT_ONLY = note(NOTE_FRONT_ONLY_ID, {
    denomination: "5 lei",
    issue_date: "1920",
  }),
  SUB_NOTE = note(SUB_NOTE_ID, {
    denomination: "10 lei",
    issue_date: "1930",
  }),
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: undefined,
      children: [],
      cover_note: undefined,
      cover_note_id: undefined,
      id,
      name: undefined,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: undefined,
      position: 1,
    });
  },
  groupingNode = function groupingNode({
    id,
    name,
    children = [],
    position = 1,
  }: {
    readonly id: number;
    readonly name: string;
    readonly children?: readonly DomainTypes.ShowcaseNode[];
    readonly position?: number;
  }): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: undefined,
      children,
      cover_note: undefined,
      cover_note_id: undefined,
      id,
      name,
      node_type: "grouping",
      note: undefined,
      note_id: undefined,
      parent_node_id: 10,
      position,
    });
  },
  categoryNode = function categoryNode({
    id,
    name,
    children = [],
    position = 1,
  }: {
    readonly id: number;
    readonly name: string;
    readonly children?: readonly DomainTypes.ShowcaseNode[];
    readonly position?: number;
  }): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: id,
      children,
      cover_note: undefined,
      cover_note_id: undefined,
      id,
      name,
      node_type: "category",
      note: undefined,
      note_id: undefined,
      parent_node_id: undefined,
      position,
    });
  },
  presentationTree =
    function presentationTree(): readonly DomainTypes.ShowcaseNode[] {
      return [
        categoryNode({
          children: [
            noteNode(NOTE_WITH_BACK_NODE_ID, NOTE_WITH_BACK),
            groupingNode({
              children: [noteNode(SUB_NOTE_NODE_ID, SUB_NOTE)],
              id: 20,
              name: "Sub",
              position: 2,
            }),
          ],
          id: 10,
          name: "Summer",
        }),
        categoryNode({
          children: [],
          id: 11,
          name: "Vienna",
          position: 2,
        }),
      ];
    },
  openSub = async function openSub(): Promise<void> {
    await userEvent.click(
      await screen.findByRole("button", { name: "Open grouping Sub" }),
    );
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
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: presentationTree(),
      showcase_id: 1,
    });
  },
  openWithNote = async function openWithNote(): Promise<HTMLElement> {
    renderAt(SHOWCASE_ROUTES.showcase(1));

    return screen.findByRole("button", { name: "1917 · 1 leu" });
  },
  expectCardFront = function expectCardFront(card: LockedHTMLElement): void {
    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(
      within(domTypeGuards.requireHTMLElement(card)).getByRole("img"),
    ).toHaveAttribute("src", "/api/images/notes/100/front.jpg?v=rev-100");
  },
  expectCardBack = function expectCardBack(card: LockedHTMLElement): void {
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(
      within(domTypeGuards.requireHTMLElement(card)).getByRole("img"),
    ).toHaveAttribute("src", "/api/images/notes/100/back.jpg?v=rev-100");
  },
  hoverAndAssertFlipControl = async function hoverAndAssertFlipControl(
    card: LockedHTMLElement,
  ): Promise<void> {
    await userEvent.hover(domTypeGuards.requireElement(card));

    const flip = card.querySelector(".showcase-card-flip");

    expect(flip).not.toBeNull();

    await userEvent.click(required(flip));
  },
  flipCardWithPointer = async function flipCardWithPointer(
    card: LockedHTMLElement,
  ): Promise<void> {
    await userEvent.hover(domTypeGuards.requireElement(card));
    await userEvent.click(
      required(card.querySelector<HTMLElement>(".showcase-card-flip")),
    );
  },
  focusAndExpectFrontOnly = function focusAndExpectFrontOnly(
    card: LockedHTMLElement,
  ): void {
    act(() => {
      card.focus();
    });

    expect(card.querySelector(".showcase-card-flip")).not.toBeNull();

    expectCardFront(card);
  },
  expectBlurReturnsFront = function expectBlurReturnsFront(
    card: LockedHTMLElement,
  ): void {
    fireEvent.keyDown(domTypeGuards.requireElement(card), {
      key: "ArrowRight",
      shiftKey: true,
    });
    act(() => {
      card.blur();
    });
    expectCardFront(card);
  },
  openPreviewAtBack = async function openPreviewAtBack(
    card: LockedHTMLElement,
  ): Promise<void> {
    fireEvent.click(domTypeGuards.requireElement(card));
    await screen.findByRole("heading", { name: "1 leu, 1917" });
    fireEvent.click(screen.getByRole("button", { name: "Show next image" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  },
  openSubPreview = async function openSubPreview(): Promise<void> {
    renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

    const subNote = await screen.findByRole("button", {
      name: "1930 · 10 lei",
    });
    fireEvent.click(subNote);
    await screen.findByRole("heading", { name: "10 lei, 1930" });
  },
  registerNoteCardFlipTests = function registerNoteCardFlipTests(): void {
    test("hovering reveals the flip control but keeps the front", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        expect(card.querySelector(".showcase-card-flip")).toBeNull();

        await userEvent.hover(card);

        expect(card.querySelector(".showcase-card-flip")).not.toBeNull();
        expect(within(card).getByRole("img")).toHaveAttribute(
          "src",
          "/api/images/notes/100/front.jpg?v=rev-100",
        );

        await userEvent.unhover(card);

        expect(within(card).getByRole("img")).toHaveAttribute(
          "src",
          "/api/images/notes/100/front.jpg?v=rev-100",
        );
      });
    });

    test("clicking the flip control shows the back until focus leaves", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        await hoverAndAssertFlipControl(card);

        expectCardBack(card);

        // Moving the pointer out returns to the front as well.
        await userEvent.unhover(card);

        expectCardFront(card);

        await flipCardWithPointer(card);

        expect(card).toHaveAttribute("aria-pressed", "true");

        act(() => {
          card.blur();
        });

        expectCardFront(card);
      });
    });

    test("focusing never flips; shift/ctrl + arrows flip and blur returns", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        focusAndExpectFrontOnly(card);

        fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

        expectCardBack(card);

        // The chord flips instead of moving card focus to a neighbour.
        expect(card).toHaveFocus();

        fireEvent.keyDown(card, { ctrlKey: true, key: "ArrowLeft" });

        expect(card).toHaveAttribute("aria-pressed", "false");

        expectBlurReturnsFront(card);
      });
    });
  },
  registerNoteCardPreviewTests = function registerNoteCardPreviewTests(): void {
    test("a tap opens the showcase-wide image preview at the front", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        fireEvent.click(card);

        await waitFor(() => {
          expect(currentSearch()).toContain("preview=400%3Afront");
        });

        // The popover names the note; the side lives in the Front | Back toggle.
        expect(
          screen.getByRole("heading", { name: "1 leu, 1917" }),
        ).toBeInTheDocument();
        // The showcase is not a collection, so the popover names the note's own.
        expect(
          screen
            .getByRole("dialog", { name: "1 leu, 1917" })
            .querySelector(".image-popover-collection-name"),
        ).toHaveTextContent("Default");
        expect(screen.getByRole("button", { name: "Front" })).toHaveAttribute(
          "aria-pressed",
          "true",
        );
      });
    });

    test("a reload with ?preview= opens the popover", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}?preview=400%3Afront`);

        await expect(
          screen.findByRole("heading", { name: "1 leu, 1917" }),
        ).resolves.toBeInTheDocument();
        expect(currentSearch()).toBe("?preview=400%3Afront");
      });
    });

    test("the side toggle switches faces inside the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();
        fireEvent.click(card);

        await screen.findByRole("heading", { name: "1 leu, 1917" });

        fireEvent.click(screen.getByRole("button", { name: "Back" }));

        await waitFor(() => {
          expect(currentSearch()).toBe("?preview=400%3Aback");
        });

        expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute(
          "aria-pressed",
          "true",
        );
      });
    });

    test("a note without a back offers no back side", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue({
          nodes: [
            categoryNode({
              children: [noteNode(FRONT_ONLY_NODE_ID, NOTE_FRONT_ONLY)],
              id: 12,
              name: "Solo",
            }),
          ],
          showcase_id: 1,
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));

        fireEvent.click(
          await screen.findByRole("button", { name: "1920 · 5 lei" }),
        );
        await screen.findByRole("heading", { name: "5 lei, 1920" });

        const back = screen.getByRole("button", { name: "Back" });

        expect(back).toHaveAttribute("aria-disabled", "true");
        expect(back).toHaveAttribute("aria-pressed", "false");

        fireEvent.click(back);

        // The side is inert, so the address stays on the front.
        await waitFor(() => {
          expect(currentSearch()).toBe("?preview=420%3Afront");
        });
      });
    });

    test("the preview pages over the whole showcase and closes back to the level", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        // Front then back of the first note, then the nested sub note: the
        // Slideshow is showcase-wide in display order, not per level.
        await openPreviewAtBack(card);

        // Both faces live at the root, so the drill stays empty.
        expect(currentSearch()).toBe("?preview=400%3Aback");

        // The sub note lives inside grouping 20: paging to it drills the
        // Address to its containing level instead of leaving a stale level.
        fireEvent.click(
          screen.getByRole("button", { name: "Show next image" }),
        );
        await screen.findByRole("heading", { name: "10 lei, 1930" });
        await waitFor(() => {
          expect(currentSearch()).toBe("?node=20&preview=410%3Afront");
        });

        await userEvent.click(
          screen.getByRole("button", { name: "Close preview" }),
        );
        await waitFor(() => {
          expect(currentSearch()).toBe("?node=20");
        });

        expect(
          screen.getByRole("button", { name: "1930 · 10 lei" }),
        ).toBeInTheDocument();
      });
    });

    test("paging from a drilled level back to a root note drops the drill", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await openSubPreview();

        expect(currentSearch()).toBe("?node=20&preview=410%3Afront");

        // The previous image is the root note's back: the drill follows it to
        // The expanded root instead of naming a level it is not on.
        fireEvent.click(
          screen.getByRole("button", { name: "Show previous image" }),
        );
        await screen.findByRole("heading", { name: "1 leu, 1917" });
        await waitFor(() => {
          expect(currentSearch()).toBe("?preview=400%3Aback");
        });

        await userEvent.click(
          screen.getByRole("button", { name: "Close preview" }),
        );
        await waitFor(() => {
          expect(currentSearch()).toBe("");
        });
      });
    });

    test("a grouping card still drills instead of opening the preview", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSub();

        expect(currentSearch()).toBe("?node=20");
        expect(
          screen.queryByRole("button", { name: "Close preview" }),
        ).not.toBeInTheDocument();
      });
    });
  },
  registerNoteCardEditorTests = function registerNoteCardEditorTests(): void {
    test("a card is focusable and reports its label and pressed state", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        expect(card.tagName).toBe("BUTTON");
        expect(card).toHaveAttribute("aria-label", "1917 · 1 leu");
        expect(card).toHaveAttribute("aria-pressed", "false");
      });
    });

    test("the item menu edits the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await openWithNote();

        await userEvent.click(
          screen.getByRole("button", { name: "Actions for 1 leu 1917" }),
        );
        const menu = screen.getByRole("menu", {
          name: "Actions for 1 leu 1917",
        });
        await userEvent.click(
          within(menu).getByRole("menuitem", { name: "Edit note…" }),
        );

        await expect(
          screen.findByText("Note editor screen"),
        ).resolves.toBeInTheDocument();
        expect(screen.getByText("Note editor screen")).toHaveAttribute(
          "data-note-id",
          "100",
        );
        expect(screen.getByText("Note editor screen")).toHaveAttribute(
          "data-collection-id",
          "1",
        );
        expect(currentHash()).toBe("#edit/100");
      });
    });

    test("a reload lands back in the note editor, and closing clears it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);

        await expect(
          screen.findByText("Note editor screen"),
        ).resolves.toHaveAttribute("data-note-id", "100");
        expect(currentHash()).toBe("#edit/100");

        await userEvent.click(screen.getByRole("button", { name: "Close" }));

        await waitFor(() => {
          expect(currentHash()).toBe("");
        });

        expect(
          screen.queryByText("Note editor screen"),
        ).not.toBeInTheDocument();

        await waitFor(() => {
          expect(
            screen.getByRole("button", { name: "1917 · 1 leu" }),
          ).toHaveFocus();
        });
      });
    });

    test("saving and returning clears the #edit hash", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);
        await screen.findByText("Note editor screen");

        await userEvent.click(
          screen.getByRole("button", { name: "Save and return" }),
        );

        await waitFor(() => {
          expect(currentHash()).toBe("");
        });

        expect(
          screen.queryByText("Note editor screen"),
        ).not.toBeInTheDocument();
      });
    });

    test("saving the note refreshes the showcase row behind the rail count", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);
        await screen.findByText("Note editor screen");

        const loadsBefore = vi.mocked(getShowcases).mock.calls.length;
        await userEvent.click(
          screen.getByRole("button", { name: "Save and return" }),
        );

        await waitFor(() => {
          expect(vi.mocked(getShowcases).mock.calls.length).toBeGreaterThan(
            loadsBefore,
          );
        });
      });
    });

    test("a stale ?node= keeps the reloaded #edit editor open", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=999#edit/100`);

        await expect(
          screen.findByText("Note editor screen"),
        ).resolves.toHaveAttribute("data-note-id", "100");

        await waitFor(() => {
          expect(currentSearch()).toBe("");
        });

        expect(currentHash()).toBe("#edit/100");
      });
    });

    test("a reload keeps the node drill beside the #edit hash", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20#edit/300`);

        await expect(
          screen.findByText("Note editor screen"),
        ).resolves.toHaveAttribute("data-note-id", "300");
        expect(currentSearch()).toBe("?node=20");
        expect(currentHash()).toBe("#edit/300");

        await userEvent.click(screen.getByRole("button", { name: "Close" }));

        await waitFor(() => {
          expect(currentHash()).toBe("");
        });

        expect(currentSearch()).toBe("?node=20");
      });
    });

    test("a #edit hash for a note outside the showcase falls back to the canvas", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/999`);

        await screen.findByRole("heading", { name: "Summer" });
        await waitFor(() => {
          expect(currentHash()).toBe("");
        });

        expect(
          screen.queryByText("Note editor screen"),
        ).not.toBeInTheDocument();
      });
    });

    test("edit mode always shows the front, whatever the pointer does", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

        const card = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        });
        await userEvent.hover(card);
        act(() => {
          card.focus();
        });

        expect(within(card).getByRole("img")).toHaveAttribute(
          "src",
          "/api/images/notes/100/front.jpg?v=rev-100",
        );
      });
    });
  },
  currentPath = function currentPath(): string {
    return screen.getByTestId("pathname").textContent;
  };

describe("browsing a showcase read-only", () => {
  test("lands on expanded Categories with their contents inline", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      // One view keeps empty categories visible so they can be filled.
      expect(
        screen.getByRole("heading", { name: "Vienna" }),
      ).toBeInTheDocument();
      // A category always shows its contents: the child grouping and note are
      // Visible without opening anything.
      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "1917 · 1 leu" }),
      ).toBeInTheDocument();
    });
  });

  test("a Category shows its direct children in manual order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const noteCard = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        }),
        groupingCard = screen.getByRole("button", {
          name: "Open grouping Sub",
        }),
        section = screen.getByRole("region", { name: "Category Summer" }),
        cards = within(section).getAllByRole("button");

      expect(cards.indexOf(noteCard)).toBeLessThan(cards.indexOf(groupingCard));
    });
  });

  test("opening a Grouping shows its direct children", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSub();

      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("an empty showcase shows its message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByText("This showcase is empty."),
      ).resolves.toBeInTheDocument();
    });
  });

  test("an empty category stays visible so it can be filled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Vienna" }),
      ).resolves.toBeInTheDocument();

      const section = screen.getByRole("region", { name: "Category Vienna" });

      expect(
        within(section).getByRole("button", {
          name: "Add a note or placeholder",
        }),
      ).toBeInTheDocument();
    });
  });
});

describe("view-mode URL sync", () => {
  test("the root has no node parameter and drilling a grouping adds one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("heading", { name: "Summer" });

      expect(currentSearch()).toBe("");

      await openSub();

      expect(currentSearch()).toBe("?node=20");
    });
  });

  test("the breadcrumb moves back to the expanded root", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSub();

      expect(currentSearch()).toBe("?node=20");

      expect(
        screen.queryByRole("button", { name: "Up" }),
      ).not.toBeInTheDocument();

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      expect(currentSearch()).toBe("");
    });
  });

  test("a deep link opens the node named in the URL", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("a category deep link shows the expanded root", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=10`);

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
    });
  });

  test("each drill is a history entry so the browser Back button works", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      history.replaceState(undefined, "", SHOWCASE_ROUTES.showcase(1));
      render(<BrowserRouter>{shell()}</BrowserRouter>);
      await screen.findByRole("button", { name: "Open grouping Sub" });

      await userEvent.click(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      );
      await waitFor(() => {
        expect(location.search).toBe("?node=20");
      });

      act(() => {
        history.back();
      });

      await waitFor(() => {
        expect(location.search).toBe("");
      });

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("edit mode keeps the drill state out of the URL", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await expect(
        screen.findByRole("button", { name: "Open grouping Sub" }),
      ).resolves.toBeInTheDocument();
      expect(currentSearch()).toBe("");
    });
  });
});

describe("view/edit mode switching", () => {
  test("a bare showcase URL redirects to the view mode with the drill kept", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/portfolio/showcases/1?node=20");

      await waitFor(() => {
        expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(1));
      });

      expect(currentSearch()).toBe("?node=20");
      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("a drilled edit URL redirects to the view at the same level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcaseEdit(1)}?node=20`);

      await waitFor(() => {
        expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(1));
      });

      expect(currentSearch()).toBe("?node=20");

      const breadcrumb = await screen.findByRole("navigation", {
        name: "Showcase breadcrumb",
      });

      expect(within(breadcrumb).getByText("Sub")).toBeInTheDocument();
      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("the one view has no Save or Cancel", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("heading", { name: "Summer" });

      expect(
        screen.queryByRole("button", { name: "Save" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Cancel" }),
      ).not.toBeInTheDocument();
    });
  });

  test("an unresolvable edit entry falls back to the root", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcaseEdit(1)}?node=999`);

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();

      await waitFor(() => {
        expect(currentSearch()).toBe("");
      });
    });
  });
});

describe("entering a node", () => {
  test("announces the showcase and the drilled grouping in a polite live region", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const status = await screen.findByRole("status");

      expect(status).toHaveAttribute("aria-live", "polite");

      await waitFor(() => {
        expect(status).toHaveTextContent("My showcase, 2 cards");
      });

      await openSub();

      await waitFor(() => {
        expect(status).toHaveTextContent("Sub, 1 card");
      });
    });
  });
});

describe("the note card in view mode", () => {
  registerNoteCardFlipTests();
  registerNoteCardPreviewTests();
  registerNoteCardEditorTests();
});
