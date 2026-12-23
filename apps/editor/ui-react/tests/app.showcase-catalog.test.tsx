import { MemoryRouter, useLocation } from "react-router-dom";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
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
    createCatalogEntry,
    deleteNode,
    getAllNotes,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    replaceCatalogEntryWithNote,
    updateCatalogEntry,
    updateNode,
    updateNote,
  } = apiModule,
  {
    makeCatalogEntry,
    makeCollection,
    makeImage,
    makeNote,
    makeShowcase,
    makeShowcaseNode,
    makeTag,
  } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule;

interface RenderView {
  readonly container: LockedHTMLElement;
  readonly unmount: () => void;
}

// The catalog checklist tests drive the real shell (sidebar + routes) with the
// Web API mocked. The other screens are stubbed so the assertions land on the
// Showcase canvas, the ownership menu, the finder, and Slideshow.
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
      updateNote: vi.fn(),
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
      showCounter,
    }: {
      readonly noteId: number;
      readonly selectedCollectionId: number | undefined;
      readonly showCounter: boolean;
    }) => JSX.Element;
  } => {
    const returnValue = {
      default: ({
        noteId,
        selectedCollectionId,
        showCounter,
      }: {
        readonly noteId: number;
        readonly selectedCollectionId: number | undefined;
        readonly showCounter: boolean;
      }): JSX.Element => {
        const returnValue = (
          <div
            data-collection-id={selectedCollectionId}
            data-note-id={noteId}
            data-show-counter={showCounter}
          >
            Note editor screen
          </div>
        );
        return returnValue;
      },
    };
    return returnValue;
  },
);

const requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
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
  OWNED_NOTE_ID = 101,
  SECOND_OWNED_NOTE_ID = 105,
  SEEN_NOTE_ID = 103,
  PICKER_NOTE_ID = 201,
  CATALOG_26_NOTE_ID = 106,
  CATALOG_27_NOTE_ID = 107,
  OWNED_NOTE_NODE_ID = 30,
  SECOND_NOTE_NODE_ID = 31,
  THIRD_CHILD_NODE_ID = 32,
  PRESENTATION_NOTE_NODE_ID = 400,
  SECOND_PRESENTATION_NODE_ID = 401,
  BARE_NOTE_NODE_ID = 402,
  ENTRY_NODE_ID = 22,
  FIRST_ROOT_CHILD_NODE_ID = 20,
  FIRST_PLACEHOLDER_NODE_ID = 501,
  SECOND_PLACEHOLDER_NODE_ID = 502,
  THIRD_POSITION = 3,
  FOURTH_POSITION = 4,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      collection_id: 1,
      id,
      images: overrides.images ?? [FRONT(id)],
      updated_at: `rev-${id}`,
      ...overrides,
    });
  },
  OWNED_NOTE = note(OWNED_NOTE_ID, {
    catalog_number: "22a",
    denomination: "1 leu",
    issue_date: "1917",
  }),
  SECOND_OWNED_ENTRY_NOTE = note(SECOND_OWNED_NOTE_ID, {
    catalog_number: "23b",
    denomination: "2 lei",
    issue_date: "1919",
  }),
  SEEN_NOTE = note(SEEN_NOTE_ID, {
    catalog_number: "24c",
    denomination: "5 lei",
    issue_date: "1920",
    owned: false,
  }),
  PICKER_NOTE = note(PICKER_NOTE_ID, {
    catalog_number: "25d",
    denomination: "10 lei",
    issue_date: "1921",
  }),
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
  entryNode = function entryNode(
    id: number,
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> = {},
    position = 1,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      entry: makeCatalogEntry({
        denomination: "1 leu",
        issue_date: "1917",
        ...entry,
      }),
      id,
      node_type: "catalog_entry",
      parent_node_id: 10,
      position,
    });
  },
  categoryNode = function categoryNode(
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children,
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  catalogTree = function catalogTree(): readonly DomainTypes.ShowcaseNode[] {
    return [
      categoryNode([
        // Two owned note leaves, one seen reference, and one planned shell: the
        // Three card states the checklist paints.
        noteNode(OWNED_NOTE_NODE_ID, OWNED_NOTE),
        noteNode(SECOND_NOTE_NODE_ID, SECOND_OWNED_ENTRY_NOTE, 2),
        noteNode(THIRD_CHILD_NODE_ID, SEEN_NOTE, THIRD_POSITION),
        entryNode(
          ENTRY_NODE_ID,
          { catalog_number: "25d", denomination: "10 lei", issue_date: "1921" },
          FOURTH_POSITION,
        ),
      ]),
    ];
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <span data-testid="hash">{location.hash}</span>;
  },
  ShowcaseTestApp = function ShowcaseTestApp(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <LocationProbe />
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <ShowcaseTestApp />
      </MemoryRouter>,
    );
  },
  openShowcase = async function openShowcase(
    tree: readonly DomainTypes.ShowcaseNode[] = catalogTree(),
    hash = "",
  ): Promise<ReturnType<typeof render>> {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: tree,
      showcase_id: 1,
    });
    const result = renderAt(`${SHOWCASE_ROUTES.showcase(1)}${hash}`);
    await screen.findByRole("heading", { name: "Summer" });
    return result;
  },
  expectNoteEditorOpen = function expectNoteEditorOpen(): void {
    const editor = screen.getByText("Note editor screen");

    expect(editor).toHaveAttribute("data-note-id", String(OWNED_NOTE_ID));
    expect(editor).toHaveAttribute("data-collection-id", "1");
    expect(editor).toHaveAttribute("data-show-counter", "false");
  },
  summary = function summary(container: LockedHTMLElement): Element | null {
    return container.querySelector(".showcase-filter-progress");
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
        makeShowcase({
          catalog_entry_count: 4,
          entry_count: 4,
          id: 1,
          name: "My showcase",
          note_count: 0,
          owned_count: 3,
        }),
      ],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [PICKER_NOTE] });
    vi.mocked(updateNote).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const returnValue = {
        note: makeNote({
          ...OWNED_NOTE,
          ...payload,
          id,
          tags: OWNED_NOTE.tags,
        }),
      };
      return returnValue;
    });
  },
  layoutGroup = function layoutGroup(): HTMLElement {
    return screen.getByRole("group", { name: "Card layout" });
  },
  grid = function grid(): HTMLElement {
    return screen.getAllByTestId("showcase-grid")[0];
  },
  presentationOnlyTree =
    function presentationOnlyTree(): DomainTypes.ShowcaseNode[] {
      return [
        categoryNode([
          noteNode(PRESENTATION_NOTE_NODE_ID, OWNED_NOTE),
          noteNode(SECOND_PRESENTATION_NODE_ID, SEEN_NOTE, 2),
        ]),
      ];
    },
  noteCard = function noteCard(name: string): HTMLElement {
    return screen.getByRole("button", { name });
  },
  expectFullToolbarAndFilters = function expectFullToolbarAndFilters(
    container: LockedHTMLElement,
  ): void {
    expect(container.querySelector(".showcase-filter-bar")).not.toBeNull();
    expect(
      container.querySelector(
        ":scope .showcase-filter-bar .showcase-photo-size-control",
      ),
    ).not.toBeNull();
    expect(
      screen.getByRole("group", { name: "Card filters" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All (2)" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Owned (1)" }),
    ).toBeInTheDocument();
  },
  expectPresentationOnlyFilterControls =
    function expectPresentationOnlyFilterControls(): void {
      expect(
        screen.getByRole("button", { name: "Seen (1)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Unseen (0)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("progressbar", { name: "Owned cards" }),
      ).toHaveAttribute("aria-valuemax", "2");
      expect(
        screen.getByRole("group", { name: "Card layout" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Slideshow" })).toBeEnabled();
    },
  expectPresentationOnlyCards = function expectPresentationOnlyCards(
    container: LockedHTMLElement,
  ): void {
    expect(noteCard("Pick 22a · 1917 · 1 leu")).toBeInTheDocument();
    // A note leaf reads as a catalog card even without a placeholder in the
    // Tree: same compact code line and the same ownership footer.
    expect(
      container.querySelector(".showcase-card--catalog.showcase-card--labels"),
    ).not.toBeNull();
    expect(
      noteCard("Pick 22a · 1917 · 1 leu is owned. Mark as not owned"),
    ).toBeInTheDocument();
  },
  expectReplaceNoteDialogOpened = async function expectReplaceNoteDialogOpened(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Actions for 1 leu Pick 22a 1917" }),
    );

    const menu = screen.getByRole("menu", {
      name: "Actions for 1 leu Pick 22a 1917",
    });

    await user.click(
      within(menu).getByRole("menuitem", { name: "Replace with a note…" }),
    );

    await expect(
      screen.findByRole("heading", {
        name: "Replace “Pick 22a · 1917 · 1 leu” with a note",
      }),
    ).resolves.toBeInTheDocument();
  },
  expectOwnNoteNotReplacementCandidate =
    function expectOwnNoteNotReplacementCandidate(): void {
      // The note the card already holds is not a replacement candidate.
      expect(
        screen.queryByRole("checkbox", { name: /1 leu · 1917/ }),
      ).not.toBeInTheDocument();
    },
  choosePickerNoteAndConfirmReplacement =
    async function choosePickerNoteAndConfirmReplacement(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("checkbox", { name: /10 lei · 1921/ }));
      await user.click(
        screen.getByRole("button", { name: "Use selected note" }),
      );
    },
  expectReplacementCompleted =
    async function expectReplacementCompleted(): Promise<void> {
      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(PRESENTATION_NOTE_NODE_ID, {
          note_id: PICKER_NOTE.id,
        });
      });

      await expect(
        screen.findByRole("button", { name: "Pick 25d · 1921 · 10 lei" }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("Note replaced.")).toBeInTheDocument();
    },
  expectEmptyShowcaseChrome = function expectEmptyShowcaseChrome(
    container: LockedHTMLElement,
  ): void {
    expect(container.querySelector(".showcase-filter-bar")).not.toBeNull();
    expect(
      container.querySelector(
        ":scope .showcase-filter-bar .showcase-photo-size-control",
      ),
    ).not.toBeNull();
    expect(
      screen.getByRole("group", { name: "Card layout" }),
    ).toBeInTheDocument();
    // The chips and meter keep their slots so the trailing controls never
    // Slide left on an empty showcase.
    expect(
      screen.getByRole("group", { name: "Card filters" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All (0)" })).toBeInTheDocument();
  },
  expectEmptyShowcaseCountsAndSlideshow =
    function expectEmptyShowcaseCountsAndSlideshow(): void {
      expect(screen.getByText("0 of 0 owned")).toBeInTheDocument();
      // A zero-range bar is decoration, not a progressbar.
      expect(
        screen.queryByRole("progressbar", { name: "Owned cards" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Slideshow" })).toBeDisabled();
    },
  choosePhotoSizeAndExpect = async function choosePhotoSizeAndExpect(
    user: UserEvent,
    {
      label,
      minWidth,
      size,
    }: {
      readonly label: string;
      readonly minWidth: string;
      readonly size: string;
    },
  ): Promise<void> {
    await user.click(screen.getByRole("radio", { name: label }));

    expect(grid()).toHaveAttribute("data-photo-size", size);
    expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(minWidth);
  },
  chooseLayoutAndExpect = async function chooseLayoutAndExpect(
    user: UserEvent,
    { layout, name }: { readonly layout: string; readonly name: string },
  ): Promise<void> {
    await user.click(within(layoutGroup()).getByRole("radio", { name }));

    expect(grid()).toHaveAttribute("data-catalog-layout", layout);
  },
  chooseRailLayoutAndExpectSmall =
    async function chooseRailLayoutAndExpectSmall(
      user: UserEvent,
      view: RenderView,
    ): Promise<void> {
      await chooseLayoutAndExpect(user, {
        layout: "rail",
        name: "Auction rail",
      });

      // The rail sizes its cards by column count; the photo size still feeds
      // The labels grid and the grid's data attribute.
      expect(grid()).toHaveAttribute("data-photo-size", "small");
      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "200px",
      );
      expect(
        view.container.querySelector(
          ":scope .showcase-catalog-cell .showcase-card--rail",
        ),
      ).not.toBeNull();
      expect(localStorage.getItem("noteharbor.showcaseCatalogLayout")).toBe(
        "rail",
      );
    },
  expectReloadedLayoutLabels = async function expectReloadedLayoutLabels(
    view: RenderView,
  ): Promise<void> {
    // Simulate a reload: remount against the same browser storage.
    view.unmount();

    const reloaded = renderAt(SHOWCASE_ROUTES.showcase(1));

    await screen.findByRole("group", { name: "Card layout" });

    expect(
      within(layoutGroup()).getByRole("radio", { name: "Library label" }),
    ).toBeChecked();
    expect(
      reloaded.container.querySelector(
        ":scope .showcase-catalog-cell .showcase-card--labels",
      ),
    ).not.toBeNull();
  },
  expectGroupingRailLayout = async function expectGroupingRailLayout(
    user: UserEvent,
    grouping: LockedHTMLElement,
  ): Promise<void> {
    expect(grouping).not.toHaveClass("showcase-card--grouping-rail");

    await user.click(
      within(layoutGroup()).getByRole("radio", { name: "Auction rail" }),
    );

    expect(grouping).toHaveClass("showcase-card--grouping-rail");
    expect(
      grouping.querySelector(".showcase-grouping-rail-body"),
    ).not.toBeNull();
    expect(
      grouping.querySelector(".showcase-grouping-rail-count"),
    ).toHaveTextContent("2");
    expect(grouping.querySelector(".showcase-grouping-head")).toBeNull();
  },
  expectCatalogCardTabPath = async function expectCatalogCardTabPath(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    const cell = requireElement(
        container.querySelector<HTMLElement>(
          '.showcase-reorder-cell:has(.showcase-catalog-cell[data-showcase-node-id="30"])',
        ),
      ),
      card = within(cell).getByRole("button", {
        name: /^Pick 22a · 1917 · 1 leu$/,
      }),
      trigger = within(cell).getByRole("button", { name: /^Actions for / }),
      ownership = within(cell).getByRole("button", {
        name: /is owned\. Mark as not owned/,
      });

    card.focus();

    expect(card).toHaveFocus();

    await user.tab();

    expect(trigger).toHaveFocus();

    await user.tab();

    expect(ownership).toHaveFocus();
  },
  expectSubgroupChipCounts =
    async function expectSubgroupChipCounts(): Promise<void> {
      // Drilled into Sub the same chips count the two owned cards and the one
      // Unseen position under it, so the numbers agree with the grid.
      await expect(
        screen.findByRole("button", { name: "All (3)" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Owned (2)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Seen (0)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Unseen (1)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("progressbar", { name: "Owned cards" }),
      ).toHaveAttribute("aria-valuemax", "3");
    },
  expectCatalogChips = function expectCatalogChips(): void {
    // The filter chips are the one place the three counts appear; the rail
    // Beside them adds only the owned share.
    expect(screen.getByRole("button", { name: "All (4)" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Owned (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Seen (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Unseen (1)" }),
    ).toBeInTheDocument();
  },
  expectCatalogMeterAndSummary = function expectCatalogMeterAndSummary(
    container: LockedHTMLElement,
  ): void {
    expect(
      screen.getByRole("progressbar", { name: "Owned cards" }),
    ).toHaveAttribute("aria-valuenow", "2");
    expect(
      screen.getByRole("progressbar", { name: "Owned cards" }),
    ).toHaveAttribute("aria-valuemax", "4");
    expect(summary(container)).toHaveTextContent("50%");
    // Owned: the note's photo and the OWNED state label.
    expect(
      screen.getByRole("button", { name: "Pick 22a · 1917 · 1 leu" }),
    ).toBeInTheDocument();
  },
  expectOwnedAndSeenCardStates = function expectOwnedAndSeenCardStates(
    container: LockedHTMLElement,
  ): void {
    expect(
      screen.getByRole("button", {
        name: "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
      }),
    ).toHaveTextContent("Owned");
    // Seen: the same photo (no dimming) and the same label treatment.
    expect(
      screen.getByRole("button", {
        name: "Pick 24c · 1920 · 5 lei is seen. Mark as owned",
      }),
    ).toHaveTextContent("Seen");
    expect(
      container.querySelector(".showcase-card-state--seen"),
    ).not.toBeNull();
    expect(container.querySelector(".showcase-card-image--seen")).toBeNull();
  },
  expectNoOwnedActionRow = function expectNoOwnedActionRow(
    container: LockedHTMLElement,
  ): void {
    // Both labels carry the state; the card no longer paints an action row.
    expect(container.querySelector(".showcase-catalog-foot")).toBeNull();
    expect(screen.queryByText("Mark owned")).not.toBeInTheDocument();
    expect(screen.queryByText(/Add notes/)).not.toBeInTheDocument();
  },
  expectCompactCatalogIdentity = function expectCompactCatalogIdentity(
    container: LockedHTMLElement,
  ): void {
    // The identity lives on the card's rail, not in the cell's old window bar:
    // The compact catalog code leads the photo and the metadata row carries
    // Denomination · date. The default grid is Small, which always uses the
    // Compact `P22a` catalog prefix.
    expect(
      [...container.querySelectorAll(".showcase-catalog-code")].map(
        (code: LockedElement) => code.textContent,
      ),
    ).toStrictEqual(["P22a", "P23b", "P24c", "P25d"]);
    expect(
      [...container.querySelectorAll(".showcase-catalog-line")].map(
        (line: LockedElement) => line.textContent,
      ),
    ).toStrictEqual([
      "1 leu · 1917",
      "2 lei · 1919",
      "5 lei · 1920",
      "10 lei · 1921",
    ]);
    expect(
      container.querySelector(
        ":scope .showcase-catalog-cell .showcase-card-caption",
      ),
    ).toBeNull();
    // Unseen: the neutral well and the whole card opening the finder.
    expect(
      screen.getByRole("button", {
        name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
      }),
    ).toBeInTheDocument();
  },
  expectOnlyOwnedCardVisible = function expectOnlyOwnedCardVisible(): void {
    expect(
      screen.getByRole("button", { name: "Pick 22a · 1917 · 1 leu" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
      }),
    ).not.toBeInTheDocument();
  },
  clickOwnedLabel = async function clickOwnedLabel(
    user: UserEvent,
  ): Promise<void> {
    const label = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
    });

    expect(label).not.toHaveAttribute("aria-haspopup", "menu");

    await user.click(label);
  },
  expectOwnedToggleApplied =
    async function expectOwnedToggleApplied(): Promise<void> {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();

      await waitFor(() => {
        expect(updateNote).toHaveBeenCalledTimes(1);
      });

      expect(updateNote).toHaveBeenCalledWith(
        OWNED_NOTE.id,
        expect.objectContaining({ owned: false }),
        1,
      );
      // The note leaf's own flag is now seen.
      await expect(
        screen.findByRole("button", {
          name: "Pick 22a · 1917 · 1 leu is seen. Mark as owned",
        }),
      ).resolves.toBeInTheDocument();
    },
  clickUndoAndExpectRestored = async function clickUndoAndExpectRestored(
    user: UserEvent,
  ): Promise<void> {
    const undo = await screen.findByRole("button", { name: "Undo" });

    await user.click(undo);
    await waitFor(() => {
      expect(updateNote).toHaveBeenCalledTimes(2);
    });

    expect(updateNote).toHaveBeenLastCalledWith(
      OWNED_NOTE.id,
      expect.objectContaining({ owned: true }),
      1,
    );
  },
  openReplaceNoteDialogForUnseenShell =
    async function openReplaceNoteDialogForUnseenShell(
      user: UserEvent,
    ): Promise<HTMLElement> {
      await user.click(
        screen.getByRole("button", {
          name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
        }),
      );
      return screen.findByRole("dialog", { name: "Replace note" });
    },
  pickReplacementNoteAndApply = async function pickReplacementNoteAndApply(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: /10 lei/,
      }),
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Use selected note",
      }),
    );
  },
  expectUnreplacedShellErrorState =
    async function expectUnreplacedShellErrorState(): Promise<void> {
      const errors = await screen.findAllByText(
        "The placeholder was not replaced.",
      );

      expect(errors.length).toBeGreaterThan(0);
      expect(
        screen.queryByText("Placeholder replaced with a note."),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
        }),
      ).toBeInTheDocument();
    },
  openOwnedItemActionsMenu = async function openOwnedItemActionsMenu(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: /^Actions for .*22a/ }),
    );
    return screen.getByRole("menu", { name: /^Actions for .*22a/ });
  },
  expectActionMenuItemsHaveIcons = function expectActionMenuItemsHaveIcons(
    menu: LockedHTMLElement,
  ): void {
    const items = within(domTypeGuards.requireHTMLElement(menu)).getAllByRole(
      "menuitem",
    );

    expect(items.length).toBeGreaterThan(1);

    for (const item of items) {
      expect(item.querySelector("svg")).not.toBeNull();
    }
  },
  clickMarkNotOwnedAndExpectUpdate =
    async function clickMarkNotOwnedAndExpectUpdate(
      user: UserEvent,
      menu: LockedHTMLElement,
    ): Promise<void> {
      const ownership = within(
        domTypeGuards.requireHTMLElement(menu),
      ).getByRole("menuitem", {
        name: "Mark this note as not owned",
      });

      await user.click(ownership);
      await waitFor(() => {
        expect(updateNote).toHaveBeenCalledWith(
          OWNED_NOTE.id,
          expect.objectContaining({ owned: false }),
          1,
        );
      });

      await expect(
        screen.findByRole("button", {
          name: "Pick 22a · 1917 · 1 leu is seen. Mark as owned",
        }),
      ).resolves.toBeInTheDocument();
    },
  openOwnedSlideshowAndCheckNotes =
    async function openOwnedSlideshowAndCheckNotes(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("button", { name: "Slideshow" }));

      const slideshow = await screen.findByRole("dialog", { name: "1 leu" });

      expect(within(slideshow).getByText(/1 of 2/)).toBeInTheDocument();
      // The seen note is skipped entirely.
      expect(within(slideshow).queryByText(/5 lei/)).not.toBeInTheDocument();

      await user.click(
        within(slideshow).getByRole("button", { name: "Close slideshow" }),
      );
    },
  clickSeenLeafAndExpectUpdate = async function clickSeenLeafAndExpectUpdate(
    user: UserEvent,
  ): Promise<void> {
    const seenLeaf = screen.getByRole("button", {
      name: "Pick 24c · 1920 · 5 lei is seen. Mark as owned",
    });

    await user.click(seenLeaf);
    await waitFor(() => {
      expect(updateNote).toHaveBeenCalledWith(
        SEEN_NOTE.id,
        expect.objectContaining({ owned: true }),
        1,
      );
    });
  },
  expectSeenLeafManagerMenuState =
    async function expectSeenLeafManagerMenuState(
      user: UserEvent,
    ): Promise<void> {
      await user.click(
        screen.getByRole("button", { name: /Actions for 5 lei/ }),
      );

      const menu = screen.getByRole("menu", { name: /Actions for 5 lei/ });

      expect(
        within(menu).queryByRole("menuitem", { name: /Notes on this entry/ }),
      ).not.toBeInTheDocument();
      expect(
        within(menu).getByRole("menuitem", {
          name: /Mark this note as not owned/,
        }),
      ).toBeInTheDocument();
    },
  mockPlaceholderCreation = function mockPlaceholderCreation(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [categoryNode()],
      showcase_id: 1,
    });
    vi.mocked(createCatalogEntry)
      .mockResolvedValueOnce({
        node: entryNode(FIRST_PLACEHOLDER_NODE_ID, {
          catalog_number: "22a",
          denomination: "20 lei",
        }),
      })
      .mockResolvedValueOnce({
        node: entryNode(SECOND_PLACEHOLDER_NODE_ID, {
          catalog_number: "22b",
          denomination: "20 lei",
        }),
      });
  },
  openAddPlaceholderDialog = async function openAddPlaceholderDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Add a note or placeholder" }),
    );
    return screen.findByRole("dialog", { name: "Add to “Summer”" });
  },
  fillPlaceholderBatch = async function fillPlaceholderBatch(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("tab", {
        name: "Placeholder",
      }),
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Catalog numbers",
      ),
      "22a, 22b",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Denomination",
      ),
      "20 lei",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText("Notes"),
      "Watch the overprint",
    );

    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByTitle(
        "Watch the overprint",
      ),
    ).toHaveTextContent("Watch the overprint");

    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Add 2 placeholders",
      }),
    );
  },
  expectPlaceholderCreationCalls =
    async function expectPlaceholderCreationCalls(): Promise<void> {
      await waitFor(() => {
        expect(createCatalogEntry).toHaveBeenCalledTimes(2);
      });

      expect(createCatalogEntry).toHaveBeenNthCalledWith(1, 1, {
        entry: {
          catalog_number: "22a",
          denomination: "20 lei",
          issue_date: "",
          notes: "Watch the overprint",
          source: "",
        },
        parentId: 10,
      });
      expect(createCatalogEntry).toHaveBeenNthCalledWith(2, 1, {
        entry: {
          catalog_number: "22b",
          denomination: "20 lei",
          issue_date: "",
          notes: "Watch the overprint",
          source: "",
        },
        parentId: 10,
      });
      await expect(
        screen.findByRole("button", {
          name: /Pick 22a · 1917 · 20 lei is unseen/,
        }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: /Pick 22b · 1917 · 20 lei is unseen/,
        }),
      ).toBeInTheDocument();
    },
  openEditPlaceholderDialog = async function openEditPlaceholderDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: "Actions for Pick 25d" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Edit details…" }));
    return screen.findByRole("dialog", { name: "Edit placeholder" });
  },
  fillPlaceholderDetails = async function fillPlaceholderDetails(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.clear(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Denomination",
      ),
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Denomination",
      ),
      "100 lei",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText("Source"),
      "Pick catalog",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText("Notes"),
      "Watch the overprint",
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Save details",
      }),
    );
  },
  removeShellFromMenu = async function removeShellFromMenu(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Actions for Pick 25d" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Remove from showcase…" }),
    );

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
  },
  registerPresentationShowcaseTests =
    function registerPresentationShowcaseTests(): void {
      test("keeps the full view toolbar without placeholders", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { container } = await openShowcase(presentationOnlyTree());

          expectFullToolbarAndFilters(container);
          expectPresentationOnlyFilterControls();
          expectPresentationOnlyCards(container);
        });
      });

      test("filters note cards by ownership", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await openShowcase(presentationOnlyTree());

          await user.click(screen.getByRole("button", { name: "Owned (1)" }));

          expect(noteCard("Pick 22a · 1917 · 1 leu")).toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: "Pick 24c · 1920 · 5 lei" }),
          ).not.toBeInTheDocument();
        });
      });

      test("switches the note cards between the two layouts", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await openShowcase(presentationOnlyTree());

          expect(
            container.querySelector(
              ".showcase-card--catalog.showcase-card--labels",
            ),
          ).not.toBeNull();

          await user.click(
            within(
              screen.getByRole("group", { name: "Card layout" }),
            ).getByRole("radio", { name: "Auction rail" }),
          );

          expect(screen.getAllByTestId("showcase-grid")[0]).toHaveAttribute(
            "data-catalog-layout",
            "rail",
          );
          expect(
            container.querySelector(
              ".showcase-card--catalog.showcase-card--rail",
            ),
          ).not.toBeNull();
          expect(noteCard("Pick 22a · 1917 · 1 leu")).toBeInTheDocument();
        });
      });

      test("a presentation note's footer toggles ownership", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await openShowcase(presentationOnlyTree());

          await user.click(
            noteCard("Pick 24c · 1920 · 5 lei is seen. Mark as owned"),
          );

          expect(updateNote).toHaveBeenCalledWith(
            SEEN_NOTE_ID,
            expect.objectContaining({ owned: true }),
            1,
          );
        });
      });

      test("a complete presentation showcase wears the Complete chip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { container } = await openShowcase([
            categoryNode([noteNode(PRESENTATION_NOTE_NODE_ID, OWNED_NOTE)]),
          ]);

          expect(summary(container)).toHaveTextContent("Complete");
        });
      });

      test("reads the note text on the card, with no info tooltip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const detailed = {
              ...OWNED_NOTE,
              notes: "A printer's mark in the margin.",
              tags: [makeTag({ name: "margin" })],
            },
            { container } = await openShowcase([
              categoryNode([noteNode(PRESENTATION_NOTE_NODE_ID, detailed)]),
            ]);

          expect(
            container.querySelector(".showcase-card-notes-text"),
          ).toHaveTextContent("A printer's mark in the margin.");
          // The card is the catalog card: no info icon and no `i` tooltip.
          expect(container.querySelector(".showcase-card-info")).toBeNull();

          fireEvent.keyDown(noteCard("Pick 22a · 1917 · 1 leu"), { key: "i" });

          expect(container.querySelector(".showcase-card-tooltip")).toBeNull();
        });
      });
    },
  registerPresentationShowcaseEditingTests =
    function registerPresentationShowcaseEditingTests(): void {
      test("a note with no catalog metadata still renders", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const bare = makeNote({ id: 150 });
          await openShowcase([
            categoryNode([noteNode(BARE_NOTE_NODE_ID, bare)]),
          ]);

          expect(noteCard("Untitled note")).toBeInTheDocument();
        });
      });

      test("uses the neutral empty copy without owned cards", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await openShowcase([
            categoryNode([noteNode(SECOND_PRESENTATION_NODE_ID, SEEN_NOTE)]),
          ]);

          await user.click(screen.getByRole("button", { name: "Owned (0)" }));

          expect(
            screen.getByText("Mark a seen card owned to see it here."),
          ).toBeInTheDocument();
        });
      });

      test("presents only the owned notes, like a checklist", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await openShowcase(presentationOnlyTree());

          await user.click(screen.getByRole("button", { name: "Slideshow" }));

          {
            const slideshow = await screen.findByRole("dialog", {
              name: "1 leu",
            });

            expect(within(slideshow).getByText(/1 of 1/)).toBeInTheDocument();
            expect(
              within(slideshow).queryByRole("button", {
                name: "Next note: 5 lei 1920",
              }),
            ).not.toBeInTheDocument();
          }
        });
      });

      test("a note card can be replaced with another library note in place", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();

          vi.mocked(getAllNotes).mockResolvedValue({
            notes: [OWNED_NOTE, PICKER_NOTE],
          });
          await openShowcase(presentationOnlyTree());
          await expectReplaceNoteDialogOpened(user);
          expectOwnNoteNotReplacementCandidate();

          vi.mocked(updateNode).mockResolvedValue({
            node: noteNode(PRESENTATION_NOTE_NODE_ID, PICKER_NOTE),
          });
          await choosePickerNoteAndConfirmReplacement(user);
          await expectReplacementCompleted();
        });
      });

      test("keeps the view toolbar on an empty showcase", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getShowcaseTree).mockResolvedValue({
            nodes: [],
            showcase_id: 1,
          });
          const { container } = renderAt(SHOWCASE_ROUTES.showcase(1));

          await screen.findByText("This showcase is empty.");

          expectEmptyShowcaseChrome(container);
          expectEmptyShowcaseCountsAndSlideshow();
        });
      });
    },
  registerCatalogChecklistTests =
    function registerCatalogChecklistTests(): void {
      test("prints the owned share beside the meter, not just a percentage", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          await openShowcase();

          // The meter never needs a hover to say what it measures.
          expect(screen.getByText("2 of 4 owned")).toBeInTheDocument();
          expect(screen.getByText("50%")).toBeInTheDocument();
        });
      });

      test("the chips and the meter describe the level you stand in", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            group = makeShowcaseNode({
              children: [
                noteNode(OWNED_NOTE_NODE_ID, OWNED_NOTE),
                noteNode(SECOND_NOTE_NODE_ID, SECOND_OWNED_ENTRY_NOTE, 2),
                entryNode(
                  THIRD_CHILD_NODE_ID,
                  { catalog_number: "25d" },
                  THIRD_POSITION,
                ),
              ],
              id: 50,
              name: "Sub",
              node_type: "grouping",
              parent_node_id: 10,
              position: 5,
            });

          await openShowcase([
            categoryNode([
              noteNode(FIRST_ROOT_CHILD_NODE_ID, SEEN_NOTE),
              group,
            ]),
          ]);

          // At the root the counts describe the whole showcase tree.
          expect(
            screen.getByRole("button", { name: "All (4)" }),
          ).toBeInTheDocument();
          expect(
            screen.getByRole("button", { name: "Owned (2)" }),
          ).toBeInTheDocument();

          await user.click(
            screen.getByRole("button", { name: "Open grouping Sub" }),
          );

          await expectSubgroupChipCounts();
        });
      });

      test("an empty filter at this level offers a way back to every card", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            group = makeShowcaseNode({
              children: [noteNode(OWNED_NOTE_NODE_ID, OWNED_NOTE)],
              id: 50,
              name: "Sub",
              node_type: "grouping",
              parent_node_id: 10,
            });

          await openShowcase([categoryNode([group])]);
          await user.click(
            await screen.findByRole("button", { name: "Open grouping Sub" }),
          );

          // Seen exists in the showcase but not under Sub.
          await user.click(
            await screen.findByRole("button", { name: "Seen (0)" }),
          );

          expect(screen.getByText("No seen cards.")).toBeInTheDocument();

          await user.click(
            screen.getByRole("button", { name: "Show all cards" }),
          );

          expect(
            screen.getByRole("button", { name: "All (1)" }),
          ).toHaveAttribute("aria-pressed", "true");
          expect(screen.queryByText("No seen cards.")).not.toBeInTheDocument();
        });
      });

      test("a failed load names the problem and offers Try again", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(getShowcaseTree)
            .mockRejectedValueOnce(new Error("The store is offline."))
            .mockResolvedValueOnce({ nodes: catalogTree(), showcase_id: 1 });

          renderAt(SHOWCASE_ROUTES.showcase(1));

          await expect(
            screen.findByText("Could not load this showcase."),
          ).resolves.toBeInTheDocument();
          expect(screen.getByText("The store is offline.")).toBeInTheDocument();

          await user.click(screen.getByRole("button", { name: "Try again" }));

          await expect(
            screen.findByRole("heading", { name: "Summer" }),
          ).resolves.toBeInTheDocument();
        });
      });

      test("paints the three card states and the header counts", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { container } = await openShowcase();

          expectCatalogChips();
          expectCatalogMeterAndSummary(container);
          expectOwnedAndSeenCardStates(container);
          expectNoOwnedActionRow(container);
          expectCompactCatalogIdentity(container);
        });
      });

      test("the flip chord flips without moving card focus", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const first = note(CATALOG_26_NOTE_ID, {
              catalog_number: "26a",
              denomination: "2 lei",
              images: [FRONT(CATALOG_26_NOTE_ID), BACK(CATALOG_26_NOTE_ID)],
              issue_date: "1922",
            }),
            second = note(CATALOG_27_NOTE_ID, {
              catalog_number: "27a",
              denomination: "3 lei",
              images: [FRONT(CATALOG_27_NOTE_ID), BACK(CATALOG_27_NOTE_ID)],
              issue_date: "1923",
            });
          await openShowcase([
            categoryNode([
              noteNode(PRESENTATION_NOTE_NODE_ID, first),
              noteNode(SECOND_PRESENTATION_NODE_ID, second, 2),
            ]),
          ]);

          {
            const card = await screen.findByRole("button", {
              name: /^Pick 26a · 1922 · 2 lei$/,
            });
            act(() => {
              card.focus();
            });

            fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

            expect(card).toHaveAttribute("aria-pressed", "true");
            expect(card).toHaveFocus();
          }

          expect(
            screen.getByRole("button", { name: /^Pick 27a · 1923 · 3 lei$/ }),
          ).not.toHaveFocus();
        });
      });

      test("keeps the compact catalog code at the default photo size", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { container } = await openShowcase(),
            firstCode = (): Element | null =>
              container.querySelector(".showcase-catalog-code"),
            grid = (): HTMLElement => {
              const returnValue = requireElement(
                container.querySelector<HTMLElement>(
                  "[data-testid='showcase-grid']",
                ),
              );
              return returnValue;
            };

          expect(firstCode()).toHaveTextContent("P22a");
          expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
            "200px",
          );
        });
      });

      test("keeps the compact catalog code across Large and Medium photo sizes", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            { container } = await openShowcase(),
            firstCode = (): Element | null =>
              container.querySelector(".showcase-catalog-code"),
            grid = (): HTMLElement => {
              const returnValue = requireElement(
                container.querySelector<HTMLElement>(
                  "[data-testid='showcase-grid']",
                ),
              );
              return returnValue;
            };

          await user.click(screen.getByRole("radio", { name: "Large" }));

          expect(firstCode()).toHaveTextContent("P22a");
          expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
            "480px",
          );

          await user.click(screen.getByRole("radio", { name: "Medium" }));

          expect(firstCode()).toHaveTextContent("P22a");
          expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
            "320px",
          );
        });
      });
    },
  registerCatalogChecklistMenuTests =
    function registerCatalogChecklistMenuTests(): void {
      test("the sidebar counts owned over total entries", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { container } = await openShowcase(),
            marks = [...container.querySelectorAll(".sidebar-link-mark")];

          expect(
            marks.map((mark: LockedElement) => mark.textContent),
          ).toContain("3/4");
        });
      });

      test("filters narrow the grid and keep an empty filter calm", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            tree = [
              categoryNode([
                noteNode(FIRST_ROOT_CHILD_NODE_ID, OWNED_NOTE),
                entryNode(
                  ENTRY_NODE_ID,
                  {
                    catalog_number: "25d",
                    denomination: "10 lei",
                    issue_date: "1921",
                  },
                  2,
                ),
              ]),
            ];

          await openShowcase(tree);

          await user.click(screen.getByRole("button", { name: /^Owned/ }));

          expectOnlyOwnedCardVisible();

          await user.click(screen.getByRole("button", { name: /^Seen/ }));

          expect(screen.getByText("No seen cards.")).toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: "Pick 22a · 1917 · 1 leu" }),
          ).not.toBeInTheDocument();

          await user.click(screen.getByRole("button", { name: /^All/ }));

          expect(
            screen.getByRole("button", {
              name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
            }),
          ).toBeInTheDocument();
        });
      });

      test("the owned label marks the displayed note not owned and Undo restores it", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();

          await openShowcase();
          await clickOwnedLabel(user);
          await expectOwnedToggleApplied();
          await clickUndoAndExpectRestored(user);
        });
      });

      test("clicking a seen card opens the note instead of marking it owned", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            tree = [
              categoryNode([
                entryNode(ENTRY_NODE_ID, {
                  catalog_number: "25d",
                  denomination: "10 lei",
                  issue_date: "1921",
                }),
                noteNode(PRESENTATION_NOTE_NODE_ID, SEEN_NOTE, 2),
              ]),
            ];
          await openShowcase(tree);

          await user.click(
            screen.getByRole("button", { name: "Pick 24c · 1920 · 5 lei" }),
          );

          expect(updateNote).not.toHaveBeenCalled();
          await expect(
            screen.findByRole("dialog", { name: /5 lei.*Pick 24c/ }),
          ).resolves.toBeInTheDocument();
        });
      });

      test("an unseen shell opens the finder and a picked note replaces it", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();

          vi.mocked(replaceCatalogEntryWithNote).mockResolvedValue({
            node: noteNode(ENTRY_NODE_ID, PICKER_NOTE, THIRD_POSITION),
          });
          await openShowcase();

          {
            const dialog = await openReplaceNoteDialogForUnseenShell(user);

            expect(
              within(dialog).getByText("Replace “Pick 25d” with a note"),
            ).toBeInTheDocument();

            await pickReplacementNoteAndApply(user, dialog);

            await waitFor(() => {
              expect(replaceCatalogEntryWithNote).toHaveBeenCalledWith(
                ENTRY_NODE_ID,
                PICKER_NOTE.id,
              );
            });

            await expect(
              screen.findByRole("button", {
                name: "Pick 25d · 1921 · 10 lei",
              }),
            ).resolves.toBeInTheDocument();
          }
        });
      });

      test("a reply that leaves the shell is reported instead of toasted as replaced", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();

          // A server that ignores the conversion answers 200 with the unchanged
          // Shell; the canvas must not claim the shell became a note.
          vi.mocked(replaceCatalogEntryWithNote).mockResolvedValue({
            node: entryNode(
              ENTRY_NODE_ID,
              {
                catalog_number: "25d",
                denomination: "10 lei",
                issue_date: "1921",
              },
              THIRD_POSITION,
            ),
          });
          await openShowcase();

          {
            const dialog = await openReplaceNoteDialogForUnseenShell(user);

            await pickReplacementNoteAndApply(user, dialog);
            await expectUnreplacedShellErrorState();
          }
        });
      });

      test("the item menu offers ownership alongside the item actions, all with icons", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();

          await openShowcase();

          {
            const menu = await openOwnedItemActionsMenu(user);

            expectActionMenuItemsHaveIcons(menu);
            await clickMarkNotOwnedAndExpectUpdate(user, menu);
          }
        });
      });
    },
  registerCatalogChecklistFinderTests =
    function registerCatalogChecklistFinderTests(): void {
      test("the item menu edits the displayed note", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          await openShowcase();

          await user.click(
            screen.getByRole("button", { name: /^Actions for .*22a/ }),
          );
          {
            const menu = screen.getByRole("menu", {
              name: /^Actions for .*22a/,
            });
            await user.click(
              within(menu).getByRole("menuitem", { name: "Edit note…" }),
            );
          }

          await expect(
            screen.findByText("Note editor screen"),
          ).resolves.toBeInTheDocument();

          expectNoteEditorOpen();

          expect(screen.getByTestId("hash")).toHaveTextContent("#edit/101");
        });
      });

      test("a reload reopens the catalog entry's note editor", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          await openShowcase(catalogTree(), "#edit/101");

          await expect(
            screen.findByText("Note editor screen"),
          ).resolves.toBeInTheDocument();

          expectNoteEditorOpen();
        });
      });

      test("slideshow lists only owned notes", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();

          await openShowcase();
          await openOwnedSlideshowAndCheckNotes(user);
          await waitFor(() => {
            expect(
              screen.queryByRole("dialog", { name: "1 leu" }),
            ).not.toBeInTheDocument();
          });
          await waitFor(() => {
            expect(
              screen.getByRole("button", {
                name: "Pick 22a · 1917 · 1 leu",
              }),
            ).toHaveFocus();
          });
        });
      });

      test("a complete catalog wears the Complete chip", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const tree = [
              categoryNode([noteNode(FIRST_ROOT_CHILD_NODE_ID, OWNED_NOTE)]),
            ],
            { container } = await openShowcase(tree);

          expect(summary(container)).toHaveTextContent("Complete");
        });
      });

      test("a note leaf in a catalog gets the state treatment but no manager", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            tree = [
              categoryNode([
                entryNode(FIRST_ROOT_CHILD_NODE_ID, { catalog_number: "22a" }),
                noteNode(PRESENTATION_NOTE_NODE_ID, SEEN_NOTE, 2),
              ]),
            ];

          await openShowcase(tree);

          await clickSeenLeafAndExpectUpdate(user);
          await expectSeenLeafManagerMenuState(user);
        });
      });
    };

describe("a presentation-only showcase", () => {
  registerPresentationShowcaseTests();
  registerPresentationShowcaseEditingTests();
});

describe("the catalog card layouts", () => {
  test("offers Library label and Auction rail with Library label by default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase();

      const group = await screen.findByRole("group", { name: "Card layout" });

      expect(
        within(group).getByRole("radio", { name: "Library label" }),
      ).toBeChecked();
      expect(
        within(group).getByRole("radio", { name: "Auction rail" }),
      ).not.toBeChecked();
      expect(grid()).toHaveAttribute("data-catalog-layout", "labels");
      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "200px",
      );
    });
  });

  test("paints the catalog cells as Library label cards by default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await openShowcase();

      expect(
        container.querySelector(
          ":scope .showcase-catalog-cell .showcase-card--labels",
        ),
      ).not.toBeNull();
      expect(
        container.querySelector(
          ":scope .showcase-catalog-cell .showcase-card--rail",
        ),
      ).toBeNull();
    });
  });

  test("switches layouts, keeps the photo size, and remembers the choice", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        view = await openShowcase();

      await chooseRailLayoutAndExpectSmall(user, view);
      await choosePhotoSizeAndExpect(user, {
        label: "Medium",
        minWidth: "320px",
        size: "medium",
      });
      await choosePhotoSizeAndExpect(user, {
        label: "Large",
        minWidth: "480px",
        size: "large",
      });
      await choosePhotoSizeAndExpect(user, {
        label: "Small",
        minWidth: "200px",
        size: "small",
      });
      await chooseLayoutAndExpect(user, {
        layout: "labels",
        name: "Library label",
      });

      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "200px",
      );

      await expectReloadedLayoutLabels(view);
    });
  });

  test("an unknown remembered layout falls back to Library label", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem("noteharbor.showcaseCatalogLayout", "gallery");
      await openShowcase();

      await screen.findByRole("group", { name: "Card layout" });

      expect(
        within(layoutGroup()).getByRole("radio", { name: "Library label" }),
      ).toBeChecked();
      expect(grid()).toHaveAttribute("data-catalog-layout", "labels");
    });
  });

  test("the Auction rail gives a grouping a rail identity", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        group = makeShowcaseNode({
          children: [
            noteNode(PRESENTATION_NOTE_NODE_ID, OWNED_NOTE),
            noteNode(SECOND_PRESENTATION_NODE_ID, SEEN_NOTE, 2),
          ],
          id: 50,
          name: "Some",
          node_type: "grouping",
          parent_node_id: 10,
          position: 5,
        });

      await openShowcase([
        categoryNode([
          entryNode(FIRST_ROOT_CHILD_NODE_ID, { catalog_number: "22a" }),
          group,
        ]),
      ]);

      {
        const grouping = screen.getByRole("button", {
          name: "Open grouping Some",
        });

        await expectGroupingRailLayout(user, grouping);
      }
    });
  });

  test("prints the note's grade in both layouts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        graded = note(CATALOG_26_NOTE_ID, {
          catalog_number: "26e",
          denomination: "50 lei",
          issue_date: "1922",
        });
      Reflect.set(graded, "grade", "66");
      Reflect.set(graded, "grading_company", "PMG");

      {
        const { container } = await openShowcase([
          categoryNode([noteNode(OWNED_NOTE_NODE_ID, graded)]),
        ]);

        expect(
          container.querySelector(":scope .showcase-catalog-grade b"),
        ).toHaveTextContent("66");
        expect(
          container.querySelector(":scope .showcase-catalog-grade span"),
        ).toHaveTextContent("PMG");

        await user.click(
          within(layoutGroup()).getByRole("radio", { name: "Auction rail" }),
        );

        expect(
          container.querySelector(":scope .showcase-catalog-grade--rail b"),
        ).toHaveTextContent("66");
      }
    });
  });
});

describe("the keyboard path through a catalog card", () => {
  // Tab walks the card body first (the slideshow opener), then the dots, then
  // The ownership footer; arrow keys already move the card focus, so the
  // Picture is never a dead end. Focus never lands on the drag grip.
  test("the card body leads, then the actions menu, then the ownership label", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await openShowcase();

      await expectCatalogCardTabPath(user, container);
      await user.tab();

      {
        const nextCard = within(
          requireElement(
            container.querySelector<HTMLElement>(
              '.showcase-reorder-cell:has(.showcase-catalog-cell[data-showcase-node-id="31"])',
            ),
          ),
        ).getByRole("button", { name: /^Pick 23b · 1919 · 2 lei$/ });

        expect(nextCard).toHaveFocus();
      }
    });
  });

  test("the rail layout walks the same path", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await openShowcase();

      await user.click(
        within(screen.getByRole("group", { name: "Card layout" })).getByRole(
          "radio",
          { name: "Auction rail" },
        ),
      );
      await expectCatalogCardTabPath(user, container);
    });
  });

  test("an unseen shell walks its body, then its dots", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await openShowcase(),
        cell = requireElement(
          container.querySelector<HTMLElement>(
            '.showcase-reorder-cell:has(.showcase-catalog-cell[data-showcase-node-id="22"])',
          ),
        ),
        card = within(cell).getByRole("button", {
          name: /Pick 25d .* is unseen/,
        }),
        trigger = within(cell).getByRole("button", {
          name: "Actions for Pick 25d",
        });

      card.focus();

      expect(card).toHaveFocus();

      await user.tab();

      expect(trigger).toHaveFocus();
    });
  });
});

describe("the catalog checklist", () => {
  registerCatalogChecklistTests();
  registerCatalogChecklistMenuTests();
  registerCatalogChecklistFinderTests();
});

describe("placeholders in the one view", () => {
  test("the merged Add dialog creates placeholders with metadata and notes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockPlaceholderCreation();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openAddPlaceholderDialog(user);

        await fillPlaceholderBatch(user, dialog);
        await expectPlaceholderCreationCalls();
      }
    });
  });

  test("a shell shows no specimen manager or notes-on-entry affordance", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase([
        categoryNode([
          entryNode(ENTRY_NODE_ID, {
            catalog_number: "25d",
            denomination: "10 lei",
            issue_date: "1921",
          }),
        ]),
      ]);

      expect(
        screen.queryByRole("button", { name: /notes on this entry/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /choose the primary/i }),
      ).not.toBeInTheDocument();
    });
  });

  test("editing shell details writes immediately from its menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = await openShowcase([
          categoryNode([
            entryNode(ENTRY_NODE_ID, {
              catalog_number: "25d",
              denomination: "10 lei",
              issue_date: "1921",
            }),
          ]),
        ]);

      vi.mocked(updateCatalogEntry).mockResolvedValue({
        node: entryNode(ENTRY_NODE_ID, {
          catalog_number: "25d",
          denomination: "100 lei",
          issue_date: "1921",
          source: "Pick catalog",
        }),
      });

      {
        const dialog = await openEditPlaceholderDialog(user);

        await fillPlaceholderDetails(user, dialog);

        await waitFor(() => {
          expect(updateCatalogEntry).toHaveBeenCalledWith(ENTRY_NODE_ID, {
            catalog_number: "25d",
            denomination: "100 lei",
            issue_date: "1921",
            notes: "Watch the overprint",
            source: "Pick catalog",
          });
        });
        await waitFor(() => {
          expect(
            container.querySelector(".showcase-catalog-line"),
          ).toHaveTextContent("100 lei · 1921");
        });
      }
    });
  });

  test("removing a shell confirms and deletes immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      await openShowcase([
        categoryNode([
          entryNode(ENTRY_NODE_ID, {
            catalog_number: "25d",
            denomination: "10 lei",
            issue_date: "1921",
          }),
        ]),
      ]);
      vi.mocked(deleteNode).mockResolvedValue({
        node: makeShowcaseNode({ id: 22 }),
      });

      await removeShellFromMenu(user);

      await waitFor(() => {
        expect(deleteNode).toHaveBeenCalledWith(ENTRY_NODE_ID);
      });

      expect(
        screen.queryByRole("button", { name: /25d is unseen/ }),
      ).not.toBeInTheDocument();
    });
  });
});
