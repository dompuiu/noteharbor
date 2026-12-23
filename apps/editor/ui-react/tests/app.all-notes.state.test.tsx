import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import filtersSupportModule from "./app.all-notes.filters";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import runWithSetupModule from "./support/run-with-setup";
import selectFieldModule from "./support/select-field";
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

const { COLLECTIONS, NOTES, getAllNotes, getCollections, setupTest } =
    fixturesModule,
  {
    catalogLinks,
    commitFilter,
    renderAllNotes,
    renderReadyWithUser,
    renderReadyWithUserAndResult,
  } = renderSupportModule,
  {
    assertHorizontalScrollMarksScroller,
    clearEmptyStateFilters,
    pressKeyAndExpectRowFocus,
    runColumnVisibilityToggle,
    runFindSearchFlow,
  } = filtersSupportModule,
  { openSelect } = selectFieldModule;

describe("all notes screen", () => {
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
});
