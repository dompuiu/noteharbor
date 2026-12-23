import { describe, expect, test, vi } from "vitest";
import filtersSupportModule from "./app.all-notes.filters";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "@testing-library/react";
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
  } = filtersSupportModule;

describe("all notes screen", () => {
  test("renders every collection's notes with the collection named on each row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAllNotes();

      await expect(screen.findByText("Fr. 2300")).resolves.toBeInTheDocument();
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
});
