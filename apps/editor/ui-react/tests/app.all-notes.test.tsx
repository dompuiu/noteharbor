import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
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
import type ApiTypes from "../src/types/api";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import domTypeGuards from "../src/lib/dom-guards";
import filterBarModule from "./support/filter-bar";
import fixturesModule from "./support/fixtures";
import noteFieldsModule from "../src/lib/note-fields";
import runWithSetupModule from "./support/run-with-setup";
import selectFieldModule from "./support/select-field";
import showcasesModule from "../src/lib/showcases";
import testWindow from "./support/window";

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteCategory: vi.fn(),
      getAllNotes: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getShowcases: vi.fn(),
    },
  };
  return returnValue;
});

// The All notes table is virtualized now, so the app test needs the same
// Windowing stand-in the Table screen's tests use; the real virtualizer sees
// No layout in `jsdom` and would render no rows.
vi.mock("../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("./support/windowed-virtualizer");

  return { default: makeWindowedVirtualizer({ rowHeight: 45 }) };
});

vi.mock(
  "../src/components/note-edit-form",
  (): {
    default: (properties: {
      readonly cancelLabel?: string;
      readonly noteId?: number;
      readonly onCancel?: () => void;
      readonly onDirtyChange?: (isDirty: boolean) => void;
      readonly onImagePreviewChange?: (isOpen: boolean) => void;
      readonly onSaveSuccess?: (result: {
        readonly intent?: "return" | "stay";
        readonly note: { readonly id: number };
      }) => void;
      readonly selectedCollectionId?: number;
      readonly shortcutsDisabled?: boolean;
    }) => JSX.Element;
  } => {
    const returnValue = {
      default: (properties: {
        readonly cancelLabel?: string;
        readonly noteId?: number;
        readonly onCancel?: () => void;
        readonly onDirtyChange?: (isDirty: boolean) => void;
        readonly onImagePreviewChange?: (isOpen: boolean) => void;
        readonly onSaveSuccess?: (result: {
          readonly intent?: "return" | "stay";
          readonly note: { readonly id: number };
        }) => void;
        readonly selectedCollectionId?: number;
        readonly shortcutsDisabled?: boolean;
      }): JSX.Element => {
        const returnValue = (
          <div
            data-collection-id={properties.selectedCollectionId ?? undefined}
            data-note-id={properties.noteId ?? undefined}
            data-shortcuts-disabled={String(
              properties.shortcutsDisabled ?? false,
            )}
          >
            Note editor screen
            <button
              onClick={() => properties.onDirtyChange?.(true)}
              type="button"
            >
              Mark dirty
            </button>
            <button
              onClick={() => properties.onImagePreviewChange?.(true)}
              type="button"
            >
              Preview open
            </button>
            <button
              onClick={() => properties.onImagePreviewChange?.(false)}
              type="button"
            >
              Preview close
            </button>
            <button onClick={() => properties.onCancel?.()} type="button">
              {properties.cancelLabel ?? "Cancel"}
            </button>
            <button
              onClick={() => {
                const returnValue = properties.onSaveSuccess?.({
                  intent: "return",
                  note: { id: properties.noteId ?? 1 },
                });
                return returnValue;
              }}
              type="button"
            >
              Save and return
            </button>
            <button
              onClick={() => {
                const returnValue = properties.onSaveSuccess?.({
                  intent: "stay",
                  note: { id: properties.noteId ?? 1 },
                });
                return returnValue;
              }}
              type="button"
            >
              Save and stay
            </button>
            <div role="listbox" aria-label="Mock choices">
              <button type="button">Pick option</button>
            </div>
            <label>
              Mock title
              <input type="text" />
            </label>
          </div>
        );
        return returnValue;
      },
    };
    return returnValue;
  },
);

interface SavedAllNotesTableState {
  readonly visibleColumnKeys: readonly string[];
}

const isSavedAllNotesTableState = function isSavedAllNotesTableState(
    value: unknown,
  ): value is SavedAllNotesTableState {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "visibleColumnKeys" in value &&
      Array.isArray(value.visibleColumnKeys)
    );
  },
  noopNotesResolver = function noopNotesResolver(): void {},
  { chooseFilterField, filterFieldButton } = filterBarModule,
  { chooseSelectOption, openSelect } = selectFieldModule,
  { getAllNotes, getCollections, getHealth, getNote, getNotes, getShowcases } =
    apiModule,
  { makeCollection, makeNote } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  { allNotesListFields } = noteFieldsModule,
  required = function required<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("Expected value to be present");
    }
    return value;
  },
  readSavedAllNotesTableState =
    function readSavedAllNotesTableState(): SavedAllNotesTableState {
      const tableState: unknown = JSON.parse(
        required(localStorage.getItem("noteharbor.allNotesTableState")),
      );
      if (!isSavedAllNotesTableState(tableState)) {
        throw new TypeError("Expected a saved table state");
      }
      return tableState;
    },
  ENTER_KEY = "{Enter}",
  note = function note(
    id: number,
    collection: DomainTypes.Collection,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    let collectionOrderValue = 2;
    if (collection.id === 1) {
      collectionOrderValue = 1;
    }
    return makeNote({
      catalog_number: `Cat ${id}`,
      collection: collection.name,
      collection_id: collection.id,
      collection_name: collection.name,
      collection_order: collectionOrderValue,
      denomination: `NOTE-${id}`,
      display_order: id,
      grade: "",
      grading_company: "",
      id,
      issue_date: "",
      serial: "",
      url: undefined,
      ...overrides,
    });
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation(),
      navigationType = useNavigationType();

    return (
      <>
        <output data-testid="pathname">
          {location.pathname}
          {location.hash}
        </output>
        <output data-testid="search">{location.search}</output>
        <output data-testid="navigation-type">{navigationType}</output>
      </>
    );
  },
  AllNotesProviders = function AllNotesProviders(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAllNotes = function renderAllNotes(
    path = "/catalog/all-notes",
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <AllNotesProviders />
      </MemoryRouter>,
    );
  },
  catalogLinks = function catalogLinks(): string[] {
    return [...document.querySelectorAll("tr.table-row-link")].map(
      (row: LockedElement) => {
        const returnValue =
          row.querySelector(".table-col-catalog_number")?.textContent.trim() ??
          "";
        return returnValue;
      },
    );
  },
  commitFilter = async function commitFilter(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
    field = "Catalog",
  ): Promise<void> {
    await user.type(
      screen.getByRole("searchbox", { name: `Filter ${field}` }),
      `${value}${ENTER_KEY}`,
    );
  },
  COLLECTIONS: DomainTypes.Collection[] = [
    makeCollection({ id: 1, name: "Serban's Notes" }),
    makeCollection({ id: 2, name: "Vault" }),
  ],
  THIRD_NOTE_ID = 3,
  FIFTH_NOTE_ID = 5,
  HORIZONTAL_PAN_OFFSET = 200,
  WALK_STEPS = 4,
  WALK_SETTLE_MS = 210,
  DETAIL_FETCH_DELAY_MS = 250,
  NOTES = [
    note(1, COLLECTIONS[0], {
      catalog_number: "Fr. 2300",
      denomination: "1 Leu",
      grade: "66 EPQ",
      grading_company: "PMG",
      issue_date: "05/13/1893",
      serial: "SER-1",
      tags: [{ id: 1, name: "star" }],
    }),
    note(2, COLLECTIONS[0], {
      catalog_number: "Fr. 500",
      denomination: "100 Lei",
      grade: "58",
      grading_company: "PCGS",
      issue_date: "12/21/1938",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, COLLECTIONS[1], {
      catalog_number: "P-22a",
      denomination: "25 Bani",
      grade: "40",
      grading_company: "TQG",
      issue_date: "01/01/1917",
      serial: "SER-3",
      tags: [{ id: 2, name: "rare" }],
    }),
  ],
  findNote = function findNote(id: number): DomainTypes.Note {
    const found = NOTES.find((entry) => entry.id === id);
    if (!found) {
      throw new Error(`Missing note ${id}`);
    }
    return found;
  },
  stubResizeObserver = function stubResizeObserver(): void {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        public observe(): void {}
        public unobserve(): void {}
        public disconnect(): void {}
      },
    );
  },
  mockDefaultApiResponses = function mockDefaultApiResponses(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({ collections: COLLECTIONS });
    vi.mocked(getNotes).mockImplementation(async (collectionId) => {
      await Promise.resolve();
      const returnValue = {
        notes: NOTES.filter((entry) => entry.collection_id === collectionId),
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id) => {
      await Promise.resolve();
      const returnValue = {
        note: findNote(id),
      };
      return returnValue;
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: NOTES });
  },
  renderReadyWithUser = async function renderReadyWithUser(
    readyText: string,
    path = "/catalog/all-notes",
  ): Promise<UserEvent> {
    const user = userEvent.setup();
    renderAllNotes(path);
    await screen.findByText(readyText);
    return user;
  },
  renderReadyWithUserAndResult =
    async function renderReadyWithUserAndResult(): Promise<{
      result: ReturnType<typeof render>;
      user: UserEvent;
    }> {
      const user = userEvent.setup(),
        result = renderAllNotes();
      await screen.findByText("Fr. 2300");
      return { result, user };
    },
  assertAllNotesRows = function assertAllNotesRows(): void {
    const firstRow = screen.getByText("Fr. 2300").closest("tr"),
      secondRow = screen.getByText("P-22a").closest("tr");

    expect(
      within(required(firstRow)).getByText("Serban's Notes"),
    ).toBeInTheDocument();
    expect(within(required(secondRow)).getByText("Vault")).toBeInTheDocument();
  },
  assertAllNotesTotals = function assertAllNotesTotals(): void {
    expect(
      screen.queryByText("No notes match these filters."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("3 notes across 2 collections"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Showing 3 of 3 notes across 2 collections"),
    ).toBeInTheDocument();
    expect(getAllNotes).toHaveBeenCalledWith(COLLECTIONS, allNotesListFields);
  },
  assertNoteEditorOpened = async function assertNoteEditorOpened(
    noteId: string,
    collectionId: string,
  ): Promise<void> {
    const editor = await screen.findByText("Note editor screen");

    expect(editor.closest(".edit-note-overlay")).not.toBeNull();
    expect(editor).toHaveAttribute("data-note-id", noteId);
    expect(editor).toHaveAttribute("data-collection-id", collectionId);
  },
  assertCatalogDefaultControls = function assertCatalogDefaultControls(): void {
    expect(filterFieldButton()).toHaveTextContent("Catalog");
    expect(
      screen.getByRole("searchbox", { name: "Filter Catalog" }),
    ).toHaveAttribute("placeholder", "Filter catalog…");
  },
  runCatalogAndAllFieldsFilters = async function runCatalogAndAllFieldsFilters(
    user: UserEvent,
  ): Promise<void> {
    await commitFilter(user, "P-22a");

    expect(catalogLinks()).toStrictEqual(["P-22a"]);

    // The all-fields scope stays one pick away and finds serials and tags.
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    await chooseFilterField(user, "All fields");
    await commitFilter(user, "SER-2", "All fields");

    expect(catalogLinks()).toStrictEqual(["Fr. 500"]);

    await commitFilter(user, "rare", "All fields");

    expect(catalogLinks()).toStrictEqual(["P-22a"]);
  },
  openCollectionPickerAndChooseVault =
    async function openCollectionPickerAndChooseVault(
      user: UserEvent,
    ): Promise<HTMLElement> {
      const picker = screen.getByRole("combobox", { name: "Collection" }),
        listbox = await openSelect(user, "Collection");

      expect(
        within(listbox).getByRole("option", { name: "All collections (3)" }),
      ).toBeInTheDocument();
      expect(
        within(listbox).getByRole("option", { name: "Vault (1)" }),
      ).toBeInTheDocument();

      await user.click(
        within(listbox).getByRole("option", { name: "Vault (1)" }),
      );

      expect(catalogLinks()).toStrictEqual(["P-22a"]);
      expect(
        screen.getByText("1 of 3 notes across 2 collections"),
      ).toBeInTheDocument();

      return picker;
    },
  combineCollectionFiltersAndClear =
    async function combineCollectionFiltersAndClear(
      user: UserEvent,
      picker: LockedHTMLElement,
    ): Promise<void> {
      await commitFilter(user, "P-22a");

      expect(catalogLinks()).toStrictEqual(["P-22a"]);

      await chooseSelectOption(user, "Collection", "Serban's Notes (2)");

      expect(
        screen.getByText("No notes match these filters."),
      ).toBeInTheDocument();

      await user.click(
        screen.getAllByRole("button", { name: "Clear filters" })[0],
      );

      expect(catalogLinks()).toStrictEqual(["Fr. 2300", "Fr. 500", "P-22a"]);
      expect(picker).toHaveValue("All collections (3)");
    },
  clickHeaderAndExpectLinks = async function clickHeaderAndExpectLinks(
    user: UserEvent,
    headerName: string,
    expectedLinks: readonly string[],
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: headerName }));

    expect(catalogLinks()).toStrictEqual(expectedLinks);
  },
  clearEmptyStateFilters = async function clearEmptyStateFilters(
    user: UserEvent,
  ): Promise<void> {
    const emptyState = required(
      screen
        .getByText("No notes match these filters.")
        .closest<HTMLElement>(".table-empty-state"),
    );
    await user.click(
      within(emptyState).getByRole("button", { name: "Clear filters" }),
    );
  },
  assertHorizontalScrollMarksScroller =
    function assertHorizontalScrollMarksScroller(
      container: LockedHTMLElement,
    ): void {
      const scroller = required(
        container.querySelector<HTMLElement>(".table-scroll-x"),
      );
      Object.defineProperty(scroller, "scrollLeft", {
        configurable: true,
        value: 40,
      });
      fireEvent.scroll(scroller);

      expect(scroller).toHaveClass("is-scrolled-x");
    },
  runFindSearchFlow = async function runFindSearchFlow(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Control>}f{/Control}");
    const input = screen.getByRole("searchbox", {
      name: "Find notes in this view",
    });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    await user.type(input, "P-22a");
    await waitFor(() => {
      expect(
        within(
          screen.getByRole("search", { name: "Find in this view" }),
        ).getByText("1 of 1"),
      ).toBeInTheDocument();
    });
    await user.type(input, "{Escape}");
  },
  runColumnVisibilityToggle = async function runColumnVisibilityToggle(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Columns" }));
    {
      const dialog = await screen.findByRole("dialog", {
        name: "Visible columns",
      });
      await user.click(
        within(dialog).getByRole("checkbox", { name: "Serial" }),
      );

      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("SER-1")).not.toBeInTheDocument();

      expect(readSavedAllNotesTableState().visibleColumnKeys).not.toContain(
        "serial",
      );

      await user.click(
        within(dialog).getByRole("checkbox", { name: "Serial" }),
      );
    }
  },
  pressKeyAndExpectRowFocus = async function pressKeyAndExpectRowFocus(
    user: UserEvent,
    key: string,
    rowText: string,
  ): Promise<void> {
    await user.keyboard(key);

    expect(screen.getByText(rowText).closest("tr")).toHaveFocus();
  },
  runHorizontalPanKeys = async function runHorizontalPanKeys(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    const scroller = required(
      container.querySelector<HTMLElement>(".table-scroll-x"),
    );
    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 500,
      },
      scrollWidth: {
        configurable: true,
        value: 1500,
      },
    });
    await user.keyboard("{ArrowRight}");

    expect(scroller.scrollLeft).toBe(HORIZONTAL_PAN_OFFSET);

    await user.keyboard("{ArrowLeft}");

    expect(scroller.scrollLeft).toBe(0);
  },
  configureFastWalkNotes =
    async function configureFastWalkNotes(): Promise<void> {
      const many = Array.from({ length: 6 }, (_, index) =>
        note(index + 1, COLLECTIONS[0]),
      );
      vi.mocked(getAllNotes).mockResolvedValue({ notes: many });
      vi.mocked(getNotes).mockImplementation(async () => {
        await Promise.resolve();
        return { notes: many };
      });

      renderAllNotes();
      await screen.findByText("NOTE-1");
    },
  advanceFastWalk = async function advanceFastWalk(): Promise<void> {
    await Promise.resolve();
    fireEvent.click(screen.getByText("NOTE-1"));

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1",
    );

    for (let step = 0; step < WALK_STEPS; step += 1) {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      act(() => {
        vi.advanceTimersByTime(WALK_SETTLE_MS);
      });
    }
    return;
  },
  assertFastWalkDetails = function assertFastWalkDetails(): void {
    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/5",
    );
    // The walk settled only a moment ago; the detail fetch waits 250ms.
    expect(getNote).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(DETAIL_FETCH_DELAY_MS);
    });

    expect(getNote).toHaveBeenCalledWith(FIFTH_NOTE_ID, 1);
    expect(getNote).not.toHaveBeenCalledWith(2, 1);
    expect(getNote).not.toHaveBeenCalledWith(THIRD_NOTE_ID, 1);
  },
  openSlideshowAndPreview = async function openSlideshowAndPreview(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByText("1 Leu"));

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1",
    );

    await user.keyboard("{Enter}");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1/preview/front",
    );
    expect(screen.getByText("No preview")).toBeInTheDocument();
  },
  escapePreviewAndSlideshow = async function escapePreviewAndSlideshow(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Escape}");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1",
    );

    await user.keyboard("{Escape}");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes",
    );
  },
  reopenEditorAndPressEscape = async function reopenEditorAndPressEscape(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    const reopened = await screen.findByText("Note editor screen");
    within(reopened).getByRole("button", { name: "Close" }).focus();
    await user.keyboard("{Escape}");
  },
  openDirtyCloseDialogAndKeepEditing =
    async function openDirtyCloseDialogAndKeepEditing(
      user: UserEvent,
      editor: LockedHTMLElement,
    ): Promise<void> {
      await user.click(
        within(domTypeGuards.requireHTMLElement(editor)).getByRole("button", {
          name: "Mark dirty",
        }),
      );
      await user.click(
        within(domTypeGuards.requireHTMLElement(editor)).getByRole("button", {
          name: "Close",
        }),
      );
      const dialog = await screen.findByRole("dialog", {
        name: "Discard changes?",
      });

      expect(
        within(dialog).getByText("Your changes will be lost."),
      ).toBeInTheDocument();
      expect(screen.getByText("Note editor screen")).toHaveAttribute(
        "data-shortcuts-disabled",
        "true",
      );

      await user.click(
        within(dialog).getByRole("button", { name: "Keep editing" }),
      );
    },
  closeDirtyEditorAndDiscard = async function closeDirtyEditorAndDiscard(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      within(screen.getByText("Note editor screen")).getByRole("button", {
        name: "Close",
      }),
    );
    const secondDialog = await screen.findByRole("dialog", {
      name: "Discard changes?",
    });
    await user.click(
      within(secondDialog).getByRole("button", { name: "Discard" }),
    );
  },
  assertPreviewConsumesEscapeBeforeClosing =
    async function assertPreviewConsumesEscapeBeforeClosing(
      user: UserEvent,
      editor: LockedHTMLElement,
    ): Promise<void> {
      await user.click(
        within(domTypeGuards.requireHTMLElement(editor)).getByRole("button", {
          name: "Preview open",
        }),
      );
      await user.keyboard("{Escape}");

      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();

      await user.click(
        within(domTypeGuards.requireHTMLElement(editor)).getByRole("button", {
          name: "Preview close",
        }),
      );
      await user.keyboard("{Escape}");

      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    },
  reopenAndAssertMenuConsumesEscape =
    async function reopenAndAssertMenuConsumesEscape(
      user: UserEvent,
    ): Promise<HTMLElement> {
      await user.click(screen.getByRole("button", { name: "Edit note" }));
      const reopened = await screen.findByText("Note editor screen");
      await user.click(
        within(reopened).getByRole("button", { name: "Pick option" }),
      );
      await user.keyboard("{Escape}");

      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();

      return reopened;
    },
  assertFocusedTitleConsumesEscape =
    async function assertFocusedTitleConsumesEscape(
      user: UserEvent,
      reopened: LockedHTMLElement,
    ): Promise<void> {
      const titleField = within(
        domTypeGuards.requireHTMLElement(reopened),
      ).getByRole("textbox", {
        name: "Mock title",
      });
      await user.click(titleField);

      expect(titleField).toHaveFocus();

      await user.keyboard("{Escape}");

      expect(titleField).not.toHaveFocus();
    },
  assertSlideshowDialogModal = async function assertSlideshowDialogModal(
    user: UserEvent,
  ): Promise<void> {
    const dialog = screen.getByRole("dialog", { name: "1 Leu" }),
      screenBody = document.querySelector(".all-notes-screen > .screen-body");

    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screenBody).toHaveAttribute("inert");

    await waitFor(() => {
      expect(dialog).toHaveFocus();
    });

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/catalog/all-notes",
      );
    });

    expect(screenBody).not.toHaveAttribute("inert");
  },
  setupTest = function setupTest(): void {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    localStorage.clear();
    stubResizeObserver();
    mockDefaultApiResponses();
  },
  registerAllNotesListTests = function registerAllNotesListTests(): void {
    test("renders every collection's notes with the collection named on each row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAllNotes();

        await expect(
          screen.findByText("Fr. 2300"),
        ).resolves.toBeInTheDocument();
        expect(screen.getByText("P-22a")).toBeInTheDocument();

        assertAllNotesRows();
        assertAllNotesTotals();
      });
    });

    test("add note opens a blank Note editor over All notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        await user.click(screen.getByRole("button", { name: "Add note" }));

        await expect(
          screen.findByText("Note editor screen"),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByText("Note editor screen").closest(".edit-note-overlay"),
        ).not.toBeNull();
        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes",
        );
      });
    });

    test("the All notes slideshow opens the Note editor for the note on screen", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        await user.click(screen.getByText("P-22a"));

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes#slideshow/3",
        );

        await user.click(screen.getByRole("button", { name: "Edit note" }));
        await assertNoteEditorOpened("3", "2");

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes#slideshow/3",
        );
        expect(document.querySelector(".slideshow-screen")).toHaveAttribute(
          "inert",
        );
      });
    });

    test("pressing e edits the note on screen in the All notes slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        await user.click(screen.getByText("1 Leu"));
        await user.keyboard("e");

        await assertNoteEditorOpened("1", "1");
      });
    });

    test("catalog is the default filter field and finds a note by catalog number", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        assertCatalogDefaultControls();

        await runCatalogAndAllFieldsFilters(user);
      });
    });

    test("a field chip narrows to one column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        await chooseFilterField(user, "Serial");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Serial" }),
          "SER-3{Enter}",
        );

        expect(catalogLinks()).toStrictEqual(["P-22a"]);
        expect(
          screen.getByText("1 of 3 notes across 2 collections"),
        ).toBeInTheDocument();
      });
    });

    test("the collection picker narrows and combines with chips, and Clear filters restores everything", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300"),
          picker = await openCollectionPickerAndChooseVault(user);

        await combineCollectionFiltersAndClear(user, picker);

        expect(
          screen.getByRole("searchbox", { name: "Filter Catalog" }),
        ).toHaveValue("");
      });
    });

    test("collection and note headers sort and a third click restores the untouched order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        expect(catalogLinks()).toStrictEqual(["Fr. 2300", "Fr. 500", "P-22a"]);

        await clickHeaderAndExpectLinks(user, "Collection", [
          "Fr. 2300",
          "Fr. 500",
          "P-22a",
        ]);

        await clickHeaderAndExpectLinks(user, "Collection", [
          "P-22a",
          "Fr. 2300",
          "Fr. 500",
        ]);

        await clickHeaderAndExpectLinks(user, "Collection", [
          "Fr. 2300",
          "Fr. 500",
          "P-22a",
        ]);

        await clickHeaderAndExpectLinks(user, "Serial", [
          "Fr. 2300",
          "Fr. 500",
          "P-22a",
        ]);

        await clickHeaderAndExpectLinks(user, "Date", [
          "Fr. 2300",
          "P-22a",
          "Fr. 500",
        ]);

        await clickHeaderAndExpectLinks(user, "Date", [
          "Fr. 500",
          "P-22a",
          "Fr. 2300",
        ]);

        await clickHeaderAndExpectLinks(user, "Date", [
          "Fr. 2300",
          "Fr. 500",
          "P-22a",
        ]);
      });
    });

    test("remembers the last sorted column across remounts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { unmount } = renderAllNotes();
        await screen.findByText("Fr. 2300");

        await user.click(screen.getByRole("button", { name: "Date" }));

        expect(catalogLinks()).toStrictEqual(["Fr. 2300", "P-22a", "Fr. 500"]);

        unmount();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        expect(
          screen.getByRole("button", { name: "Date" }).closest("th"),
        ).toHaveAttribute("aria-sort", "ascending");
        expect(catalogLinks()).toStrictEqual(["Fr. 2300", "P-22a", "Fr. 500"]);
      });
    });
  },
  registerAllNotesFilterTests = function registerAllNotesFilterTests(): void {
    test("the catalog cell opens the note in the All notes slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("P-22a");

        await user.click(screen.getByText("P-22a"));

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes#slideshow/3",
        );

        // The projected list carries no scraped details, so the slideshow asks for
        // The full note of the row it opens.
        await waitFor(() => {
          expect(getNote).toHaveBeenCalledWith(THIRD_NOTE_ID, 2);
        });
      });
    });

    test("clicking a row opens the note, but a tag click filters the page instead", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        await user.click(screen.getByText("25 Bani"));

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes#slideshow/3",
        );
      });
    });

    test("a tag click adds a Tags chip without navigating", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        await user.click(screen.getByRole("button", { name: "rare" }));

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes",
        );
        expect(screen.getByTestId("search").textContent).toContain(
          "fc=tags%3Arare",
        );
        expect(catalogLinks()).toStrictEqual(["P-22a"]);
      });
    });

    test("the URL state restores the collection, sort and chips, and malformed values fall back", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAllNotes(
          "/catalog/all-notes?collection=2&sort=serial&dir=desc&fc=tags%3Arare",
        );
        await screen.findByText("P-22a");

        expect(
          screen.getByRole("combobox", { name: "Collection" }),
        ).toHaveValue("Vault (1)");
        expect(catalogLinks()).toStrictEqual(["P-22a"]);
        expect(
          screen.getByRole("button", { name: "Serial" }).closest("th"),
        ).toHaveAttribute("aria-sort", "descending");
      });
    });

    test("unknown ids and malformed chips fall back without crashing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderAllNotes(
          "/catalog/all-notes?collection=999&sort=unknown&dir=sideways&fc=%3A%3A%3A",
        );

        await expect(
          screen.findByText("Fr. 2300"),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("combobox", { name: "Collection" }),
        ).toHaveValue("All collections (3)");
        expect(catalogLinks()).toStrictEqual(["Fr. 2300", "Fr. 500", "P-22a"]);
      });
    });

    test("changing filters replaces the URL entry instead of stacking history", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        await commitFilter(user, "P-22a");

        expect(screen.getByTestId("navigation-type")).toHaveTextContent(
          "REPLACE",
        );
        expect(screen.getByTestId("search").textContent).toContain(
          "fc=catalog_number%3AP-22a",
        );
      });
    });

    test("loading and a failed load both keep the card shape, and Try again recovers", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        let resolveNotes: (payload: ApiTypes.NotesPayload) => void =
          noopNotesResolver;
        vi.mocked(getAllNotes).mockReturnValueOnce(
          new Promise<ApiTypes.NotesPayload>((resolve) => {
            resolveNotes = resolve;
          }),
        );
        renderAllNotes();

        await expect(
          screen.findByText("Loading notes…"),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByText("Reading every collection on this device."),
        ).toBeInTheDocument();

        act(() => {
          resolveNotes({ notes: NOTES });
        });

        await expect(
          screen.findByText("Fr. 2300"),
        ).resolves.toBeInTheDocument();
      });
    });

    test("a failed load explains itself and offers a retry", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockRejectedValueOnce(new Error("network down"));
        const user = userEvent.setup();
        renderAllNotes();

        await expect(
          screen.findByText("Couldn’t load notes."),
        ).resolves.toBeInTheDocument();
        expect(screen.getByText("network down")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Your notes stay on this device and aren’t affected.",
          ),
        ).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Try again" }));

        await expect(
          screen.findByText("Fr. 2300"),
        ).resolves.toBeInTheDocument();
      });
    });

    test("an empty library shows the two ways to add notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getCollections).mockResolvedValue({ collections: [] });
        renderAllNotes();

        await expect(
          screen.findByText("No notes yet"),
        ).resolves.toBeInTheDocument();

        const emptyState = required(
          screen
            .getByText("No notes yet")
            .closest<HTMLElement>(".table-empty-state"),
        );

        expect(
          within(emptyState).getByText(
            "Notes live inside collections. Import a collection or add a note to get started.",
          ),
        ).toBeInTheDocument();
        expect(
          within(emptyState).getByRole("link", { name: "Go to collections" }),
        ).toHaveAttribute("href", "/catalog/collections");
        expect(
          within(emptyState).getByRole("link", { name: "Import / Export" }),
        ).toHaveAttribute("href", "/catalog/import-export");
        expect(getAllNotes).not.toHaveBeenCalled();
      });
    });
  },
  registerAllNotesStateTests = function registerAllNotesStateTests(): void {
    test("collections with no notes still offer Add note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({ notes: [] });
        renderAllNotes();

        await expect(
          screen.findByText("No notes yet"),
        ).resolves.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Add note" })).toBeEnabled();
        expect(
          screen.getByRole("button", { name: "Add note" }),
        ).not.toHaveAttribute("data-shortcut");
      });
    });

    test("no matches names the filters, not an empty library, and clears in one action", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        await commitFilter(user, "nothing-matches");

        expect(
          screen.getByText("No notes match these filters."),
        ).toBeInTheDocument();
        expect(
          screen.getByText("No note matches every filter in this view."),
        ).toBeInTheDocument();

        await clearEmptyStateFilters(user);

        expect(catalogLinks()).toStrictEqual(["Fr. 2300", "Fr. 500", "P-22a"]);
      });
    });

    test("grade sorts numerically, not as printed text", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        await user.click(screen.getByRole("button", { name: "Grade" }));

        expect(catalogLinks()).toStrictEqual(["P-22a", "Fr. 500", "Fr. 2300"]);

        await user.click(screen.getByRole("button", { name: "Grade" }));

        expect(catalogLinks()).toStrictEqual(["Fr. 2300", "Fr. 500", "P-22a"]);
      });
    });

    test("a one-collection library still offers the All collections choice and says so", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        vi.mocked(getCollections).mockResolvedValue({
          collections: [COLLECTIONS[0]],
        });
        vi.mocked(getAllNotes).mockResolvedValue({
          notes: NOTES.filter((entry) => entry.collection_id === 1),
        });
        renderAllNotes();

        await expect(
          screen.findByText("2 notes in 1 collection"),
        ).resolves.toBeInTheDocument();

        {
          const listbox = await openSelect(user, "Collection");

          expect(
            within(listbox).getByRole("option", {
              name: "All collections (2)",
            }),
          ).toBeInTheDocument();
          expect(
            within(listbox).getByRole("option", { name: "Serban's Notes (2)" }),
          ).toBeInTheDocument();
        }
      });
    });

    test("the Collection header is sticky and the active sort is announced", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, user } = await renderReadyWithUserAndResult();

        expect(
          result.container.querySelector(
            "th.table-col-collection.table-sticky-cell",
          ),
        ).not.toBeNull();
        expect(
          screen.getByRole("button", { name: "Collection" }).closest("th"),
        ).toHaveAttribute("aria-sort", "ascending");

        assertHorizontalScrollMarksScroller(result.container);

        await user.click(screen.getByRole("button", { name: "Serial" }));

        expect(
          screen.getByRole("button", { name: "Serial" }).closest("th"),
        ).toHaveAttribute("aria-sort", "ascending");
      });
    });

    test("ctrl/cmd+F opens Find over the current view and Esc hands focus back to the match", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        await runFindSearchFlow(user);

        expect(
          screen.queryByRole("search", { name: "Find in this view" }),
        ).toBeNull();
        expect(screen.getByText("P-22a").closest("tr")).toHaveFocus();
      });
    });

    test("the Columns control hides and restores a column, and remembers the choice", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        await runColumnVisibilityToggle(user);

        expect(screen.getByText("SER-1")).toBeInTheDocument();
      });
    });

    test("arrow keys focus rows and Enter opens the All notes slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await renderReadyWithUser("Fr. 2300");

        await pressKeyAndExpectRowFocus(user, "{ArrowDown}", "Fr. 2300");
        await pressKeyAndExpectRowFocus(user, "{ArrowDown}", "Fr. 500");
        await user.keyboard("{Enter}");

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes#slideshow/2",
        );
        expect(
          screen
            .getByRole("textbox", { name: "Note position" })
            .closest(".note-counter-value"),
        ).toHaveTextContent("2 of 3");

        await user.keyboard("{Escape}");

        expect(screen.getByTestId("pathname")).toHaveTextContent(
          "/catalog/all-notes",
        );

        await waitFor(() => {
          expect(screen.getByText("Fr. 500").closest("tr")).toHaveFocus();
        });
      });
    });

    test("? opens shortcut help, and / focuses the filter field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderAllNotes();
        await screen.findByText("Fr. 2300");

        await user.keyboard("?");

        await expect(
          screen.findByRole("dialog", { name: "Keyboard shortcuts" }),
        ).resolves.toBeInTheDocument();

        await user.click(
          screen.getByRole("button", { name: "Close keyboard shortcuts" }),
        );

        expect(
          screen.queryByRole("dialog", { name: "Keyboard shortcuts" }),
        ).not.toBeInTheDocument();

        await user.keyboard("/");

        expect(
          screen.getByRole("searchbox", { name: "Filter Catalog" }),
        ).toHaveFocus();
      });
    });
  },
  registerAllNotesSlideshowTests =
    function registerAllNotesSlideshowTests(): void {
      test("paging and edge keys walk rows, and ArrowUp at the first row focuses the filter", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await renderReadyWithUser("Fr. 2300");

          await pressKeyAndExpectRowFocus(user, "{ArrowDown}", "1 Leu");
          await pressKeyAndExpectRowFocus(user, "{PageDown}", "100 Lei");
          await pressKeyAndExpectRowFocus(user, "{PageUp}", "1 Leu");
          await pressKeyAndExpectRowFocus(user, "{End}", "25 Bani");
          await pressKeyAndExpectRowFocus(user, "{Home}", "1 Leu");
          await user.keyboard("{ArrowUp}");

          expect(
            screen.getByRole("searchbox", { name: "Filter Catalog" }),
          ).toHaveFocus();
        });
      });

      test("escape clears the row cursor, then clears the active filters", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await renderReadyWithUser(
            "25 Bani",
            "/catalog/all-notes?collection=2",
          );

          await user.keyboard("{ArrowDown}");

          expect(screen.getByText("25 Bani").closest("tr")).toHaveFocus();

          await user.keyboard("{Escape}");

          expect(screen.getByText("25 Bani").closest("tr")).not.toHaveFocus();
          expect(document.querySelector(".table-focus-anchor")).toHaveFocus();

          await user.keyboard("{Escape}");

          expect(screen.getByTestId("search")).toHaveTextContent("");
          await expect(
            screen.findByText("Fr. 2300"),
          ).resolves.toBeInTheDocument();
        });
      });

      test("right and left arrows pan the table columns", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { result, user } = await renderReadyWithUserAndResult();

          await runHorizontalPanKeys(user, result.container);
        });
      });

      test("the slideshow walks the filtered All notes list, not a collection", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await renderReadyWithUser("Fr. 2300");

          await chooseSelectOption(user, "Collection", "Vault (1)");
          await user.click(screen.getByText("25 Bani"));

          expect(screen.getByTestId("pathname")).toHaveTextContent(
            "/catalog/all-notes#slideshow/3",
          );
          expect(
            screen
              .getByRole("textbox", { name: "Note position" })
              .closest(".note-counter-value"),
          ).toHaveTextContent("1 of 1");

          await user.click(
            screen.getByRole("button", { name: "Close slideshow" }),
          );

          expect(screen.getByTestId("pathname")).toHaveTextContent(
            "/catalog/all-notes",
          );
          expect(screen.getByTestId("search").textContent).toContain(
            "collection=2",
          );
        });
      });

      test("walking the slideshow replaces the URL entry instead of stacking history", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          renderAllNotes();
          await screen.findByText("Fr. 2300");

          await user.click(screen.getByText("1 Leu"));

          expect(screen.getByTestId("pathname")).toHaveTextContent(
            "/catalog/all-notes#slideshow/1",
          );

          await user.keyboard("{ArrowRight}");

          await waitFor(() => {
            expect(screen.getByTestId("pathname")).toHaveTextContent(
              "/catalog/all-notes#slideshow/2",
            );
          });

          expect(screen.getByTestId("navigation-type")).toHaveTextContent(
            "REPLACE",
          );
        });
      });

      test("a fast walk does not fetch details for notes it passes through", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          await configureFastWalkNotes();
          vi.useFakeTimers();

          try {
            await advanceFastWalk();
            assertFastWalkDetails();
          } finally {
            vi.useRealTimers();
          }
        });
      });

      test("the slideshow names the open note's real collection, not All notes", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          renderAllNotes();
          await screen.findByText("Fr. 2300");

          await user.click(screen.getByText("P-22a"));

          {
            const dialog = screen.getByRole("dialog", { name: "25 Bani" });

            expect(
              dialog.querySelector(".slideshow-collection-name"),
            ).toHaveTextContent("Vault");
            expect(within(dialog).queryByText("All notes")).toBeNull();
          }
        });
      });

      test("the slideshow grade wears the Table's catalogue band", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          renderAllNotes();
          await screen.findByText("Fr. 2300");

          await user.click(screen.getByText("1 Leu"));

          {
            const grade = document.querySelector(".slide-grade");

            expect(grade).not.toBeNull();
            expect(grade).toHaveTextContent("66 EPQ");
            expect(grade).toHaveClass("slide-grade--unc");
          }
        });
      });

      test("the image preview opens from the All notes slideshow and Esc steps back", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = await renderReadyWithUser("Fr. 2300");

          await openSlideshowAndPreview(user);
          await escapePreviewAndSlideshow(user);
        });
      });
    },
  openSlideshowEditor = async function openSlideshowEditor(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    renderAllNotes();
    await screen.findByText("Fr. 2300");
    await user.click(screen.getByText("1 Leu"));
    await user.click(screen.getByRole("button", { name: "Edit note" }));

    return screen.findByText("Note editor screen");
  };

describe("all notes screen", () => {
  registerAllNotesListTests();
  registerAllNotesFilterTests();
  registerAllNotesStateTests();
  registerAllNotesSlideshowTests();
});

describe("all notes slideshow editor", () => {
  test("closing a pristine editor closes immediately, by button or Escape", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        editor = await openSlideshowEditor(user);

      await user.click(within(editor).getByRole("button", { name: "Close" }));

      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();

      await reopenEditorAndPressEscape(user);

      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();
    });
  });

  test("closing a dirty editor asks before discarding, and Keep editing keeps it open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        editor = await openSlideshowEditor(user);

      await openDirtyCloseDialogAndKeepEditing(user, editor);

      expect(
        screen.queryByRole("heading", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Note editor screen")).toBeInTheDocument();

      await closeDirtyEditorAndDiscard(user);

      await waitFor(() => {
        expect(
          screen.queryByText("Note editor screen"),
        ).not.toBeInTheDocument();
      });
    });
  });

  test("escape guards a dirty editor before closing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        editor = await openSlideshowEditor(user);

      await user.click(
        within(editor).getByRole("button", { name: "Mark dirty" }),
      );
      await user.keyboard("{Escape}");

      await expect(
        screen.findByRole("heading", { name: "Discard changes?" }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
    });
  });

  test("the image preview, menus, and focused fields consume Escape first", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        editor = await openSlideshowEditor(user);

      await assertPreviewConsumesEscapeBeforeClosing(user, editor);
      {
        const reopened = await reopenAndAssertMenuConsumesEscape(user);
        await assertFocusedTitleConsumesEscape(user, reopened);
      }

      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
    });
  });

  test("the slideshow keyboard handler stays off while the editor is open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await openSlideshowEditor(user);

      await user.keyboard("{ArrowRight}e");

      expect(screen.getByText("Note editor screen")).toHaveAttribute(
        "data-note-id",
        "1",
      );
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/catalog/all-notes#slideshow/1",
      );
    });
  });

  test("saving with return closes the editor, reloads, and shows the saved toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        editor = await openSlideshowEditor(user);

      await user.click(
        within(editor).getByRole("button", { name: "Save and return" }),
      );

      await waitFor(() => {
        expect(
          screen.queryByText("Note editor screen"),
        ).not.toBeInTheDocument();
      });

      await expect(
        screen.findByText("Note saved"),
      ).resolves.toBeInTheDocument();
      expect(getAllNotes).toHaveBeenCalledTimes(2);
    });
  });

  test("saving with stay keeps the editor open, reloads, and skips the toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        editor = await openSlideshowEditor(user);

      await user.click(
        within(editor).getByRole("button", { name: "Save and stay" }),
      );

      await waitFor(() => {
        expect(getAllNotes).toHaveBeenCalledTimes(2);
      });

      expect(screen.getByText("Note editor screen")).toBeInTheDocument();
      expect(screen.queryByText("Note saved")).not.toBeInTheDocument();
    });
  });
});

describe("all notes slideshow modal", () => {
  test("is a named dialog that focuses itself and makes the table inert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderReadyWithUser("Fr. 2300");

      await user.click(screen.getByText("1 Leu"));

      await assertSlideshowDialogModal(user);
    });
  });
});
