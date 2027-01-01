import { act, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import filtersSupportModule from "./app.all-notes.filters";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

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

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.all-notes.component-mocks");
  return componentMocks.noteEditForm;
});

const { setupTest } = fixturesModule,
  {
    assertAllNotesRows,
    assertAllNotesTotals,
    assertCatalogDefaultControls,
    assertNoteEditorOpened,
    catalogLinks,
    chooseFilterField,
    renderAllNotes,
    renderReadyWithUser,
  } = renderSupportModule,
  {
    clickHeaderAndExpectLinks,
    combineCollectionFiltersAndClear,
    openCollectionPickerAndChooseVault,
    runCatalogAndAllFieldsFilters,
  } = filtersSupportModule,
  DEFAULT_LINKS = ["Fr. 2300", "Fr. 500", "P-22a"],
  COLLECTION_DESC_LINKS = ["P-22a", "Fr. 2300", "Fr. 500"],
  DATE_ASC_LINKS = ["Fr. 2300", "P-22a", "Fr. 500"],
  DATE_DESC_LINKS = ["Fr. 500", "P-22a", "Fr. 2300"],
  runInitialRowsTest = async function runInitialRowsTest(): Promise<void> {
    renderAllNotes();

    await expect(screen.findByText("Fr. 2300")).resolves.toBeInTheDocument();
    expect(screen.getByText("P-22a")).toBeInTheDocument();

    assertAllNotesRows();
    assertAllNotesTotals();
  },
  runAddNoteTest = async function runAddNoteTest(): Promise<void> {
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
  },
  runSlideshowEditorTest =
    async function runSlideshowEditorTest(): Promise<void> {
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
    },
  runEditShortcutTest = async function runEditShortcutTest(): Promise<void> {
    const user = await renderReadyWithUser("Fr. 2300");

    await user.click(screen.getByText("1 Leu"));
    await user.keyboard("e");

    await assertNoteEditorOpened("1", "1");
  },
  runCatalogFilterTest = async function runCatalogFilterTest(): Promise<void> {
    const user = await renderReadyWithUser("Fr. 2300");

    assertCatalogDefaultControls();

    await runCatalogAndAllFieldsFilters(user);
  },
  runFieldChipTest = async function runFieldChipTest(): Promise<void> {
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
  },
  runCollectionPickerTest =
    async function runCollectionPickerTest(): Promise<void> {
      const user = await renderReadyWithUser("Fr. 2300"),
        picker = await openCollectionPickerAndChooseVault(user);

      await combineCollectionFiltersAndClear(user, picker);

      expect(
        screen.getByRole("searchbox", { name: "Filter Catalog" }),
      ).toHaveValue("");
    },
  runHeaderSortingTest = async function runHeaderSortingTest(): Promise<void> {
    const user = await renderReadyWithUser("Fr. 2300");

    expect(catalogLinks()).toStrictEqual(DEFAULT_LINKS);

    await clickHeaderAndExpectLinks(user, "Collection", DEFAULT_LINKS);
    await clickHeaderAndExpectLinks(user, "Collection", COLLECTION_DESC_LINKS);
    await clickHeaderAndExpectLinks(user, "Collection", DEFAULT_LINKS);
    await clickHeaderAndExpectLinks(user, "Serial", DEFAULT_LINKS);
    await clickHeaderAndExpectLinks(user, "Date", DATE_ASC_LINKS);
    await clickHeaderAndExpectLinks(user, "Date", DATE_DESC_LINKS);
    await clickHeaderAndExpectLinks(user, "Date", DEFAULT_LINKS);
  },
  runRailEscapeTest = async function runRailEscapeTest(): Promise<void> {
    const user = userEvent.setup(),
      { unmount } = renderAllNotes(),
      readyText = await screen.findByText("Fr. 2300"),
      firstRow = readyText.closest("tr"),
      columnsButton = screen.getByRole("button", { name: "Columns" });

    act(() => {
      columnsButton.focus();
    });
    await user.keyboard("{Escape}");

    expect(columnsButton).not.toHaveFocus();

    await user.keyboard("{ArrowDown}");

    expect(firstRow).toHaveFocus();

    unmount();
  },
  runRememberSortTest = async function runRememberSortTest(): Promise<void> {
    const user = userEvent.setup(),
      { unmount } = renderAllNotes();
    await screen.findByText("Fr. 2300");

    await user.click(screen.getByRole("button", { name: "Date" }));

    expect(catalogLinks()).toStrictEqual(DATE_ASC_LINKS);

    unmount();
    renderAllNotes();
    await screen.findByText("Fr. 2300");

    expect(
      screen.getByRole("button", { name: "Date" }).closest("th"),
    ).toHaveAttribute("aria-sort", "ascending");
    expect(catalogLinks()).toStrictEqual(DATE_ASC_LINKS);
  },
  registerAllNotesTestsOne = function registerAllNotesTestsOne(): void {
    test("renders every collection's notes with the collection named on each row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runInitialRowsTest);
    });

    test("add note opens a blank Note editor over All notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAddNoteTest);
    });

    test("the All notes slideshow opens the Note editor for the note on screen", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSlideshowEditorTest);
    });
  },
  registerAllNotesTestsTwo = function registerAllNotesTestsTwo(): void {
    test("pressing e edits the note on screen in the All notes slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEditShortcutTest);
    });

    test("catalog is the default filter field and finds a note by catalog number", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCatalogFilterTest);
    });

    test("a field chip narrows to one column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFieldChipTest);
    });
  },
  registerAllNotesTestsThree = function registerAllNotesTestsThree(): void {
    test("the collection picker narrows and combines with chips, and Clear filters restores everything", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCollectionPickerTest);
    });

    test("collection and note headers sort and a third click restores the untouched order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runHeaderSortingTest);
    });

    test("remembers the last sorted column across remounts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRememberSortTest);
    });
  },
  registerAllNotesTestsFour = function registerAllNotesTestsFour(): void {
    test("escape blurs a control above the table and down focuses the first row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRailEscapeTest);
    });
  };

describe("all notes screen", () => {
  registerAllNotesTestsOne();
  registerAllNotesTestsTwo();
  registerAllNotesTestsThree();
  registerAllNotesTestsFour();
});
