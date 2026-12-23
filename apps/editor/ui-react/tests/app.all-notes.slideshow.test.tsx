import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import filtersSupportModule from "./app.all-notes.filters";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import runWithSetupModule from "./support/run-with-setup";
import selectFieldModule from "./support/select-field";
import slideshowSupportModule from "./app.all-notes.slideshow-support";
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
  { renderAllNotes, renderReadyWithUser, renderReadyWithUserAndResult } =
    renderSupportModule,
  { pressKeyAndExpectRowFocus, runHorizontalPanKeys } = filtersSupportModule,
  { chooseSelectOption } = selectFieldModule,
  {
    advanceFastWalk,
    assertFastWalkDetails,
    configureFastWalkNotes,
    escapePreviewAndSlideshow,
    openSlideshowAndPreview,
  } = slideshowSupportModule;

describe("all notes screen", () => {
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
      await expect(screen.findByText("Fr. 2300")).resolves.toBeInTheDocument();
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

      await user.click(screen.getByRole("button", { name: "Close slideshow" }));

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
});
