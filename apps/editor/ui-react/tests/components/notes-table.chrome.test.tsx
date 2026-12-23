import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import chromeAssertionsModule from "./notes-table.chrome.assertions";
import chromeSupportModule from "./notes-table.chrome.support";
import filterBarModule from "../support/filter-bar";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { chooseFilterField } = filterBarModule,
  {
    collectionNotes,
    deferReorderSave,
    dragRowToRow,
    expectDisabledDragHandles,
    filterTableBy,
    renderTable,
    requireElement,
    rowFor,
    setupTest,
  } = chromeSupportModule,
  {
    assertFooterSummaryChrome,
    assertFooterSummaryOutsideRail,
    assertLegacyToolbarCopyGone,
    assertShortcutDialogColumns,
    assertShortcutDialogContent,
  } = chromeAssertionsModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});
vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table chrome", () => {
  test("moves the reorder and shortcut instructions from the toolbar to the table foot", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");

      // The old toolbar sentence is gone.
      assertLegacyToolbarCopyGone();

      // The hint is a list of segments sharing one band: each instruction keeps
      // Its own node so a narrow window can stack them without clipping.
      const hint = screen.getByText(
          /Drag the handle or press Alt\+Up\/Down to reorder/,
        ),
        keys = requireElement(
          hint.closest<HTMLElement>(".table-footer-keys"),
          "footer keys",
        );

      expect(hint).toHaveTextContent(
        "Drag the handle or press Alt+Up/Down to reorder",
      );

      // The footer names all three key groups: the row keys, the pan pair and
      // The shortcuts key.
      expect(keys).toHaveTextContent("to browse");
      expect(keys).toHaveTextContent("shortcuts");
      expect(within(keys).getByText("?")).toBeInTheDocument();
    });
  });

  describe("footer summary and blockers", () => {
    test("the footer stops offering the arrow keys when nothing matched", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { container } = renderTable();

        await screen.findByText("AAAA");
        await filterTableBy(user, "All fields", "zzzz");

        await screen.findByText("No notes match the active filters.");

        {
          const keys = requireElement(
            container.querySelector<HTMLElement>(".table-footer-keys"),
            "footer keys",
          );

          // No rows means no arrow targets, so the hint keeps the one key that can
          // Still do something.
          expect(keys.textContent).not.toContain("to browse");
          expect(keys.textContent).toContain("shortcuts");
          expect(within(keys).getByText("?")).toBeInTheDocument();
        }
      });
    });

    test("the footer carries the view summary and the keys", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = renderTable();

        await screen.findByText("AAAA");

        // The sentence is the visible line again, in the band below the card, with
        // The keys on the right; the rail carries the controls only.
        assertFooterSummaryChrome(container);
        assertFooterSummaryOutsideRail(container);
      });
    });

    test("the footer summary follows the filter and the sort", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        await chooseFilterField(user, "Denomination");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "AAAA{Enter}",
        );

        await expect(
          screen.findByText("Showing 1 of 3 notes · sorted by # ascending"),
        ).resolves.toBeVisible();

        await user.click(screen.getByRole("button", { name: "Company" }));
        await screen.findByText(
          "Showing 1 of 3 notes · sorted by Company ascending",
        );
      });
    });

    // A filtered or re-sorted view has no manual order to show, so the grips are
    // Gone. The footer must say what is in the way instead of pointing at
    // Handles that are not on screen.
    test("the footer names the blocker when the grips are hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        await screen.findByText("AAAA");
        const user = userEvent.setup();

        await chooseFilterField(user, "Denomination");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "AAAA{Enter}",
        );

        await expect(
          screen.findByText(/Clear filters to reorder/),
        ).resolves.toBeInTheDocument();
        expect(
          screen.queryByText(
            /Drag the handle or press Alt\+Up\/Down to reorder/,
          ),
        ).not.toBeInTheDocument();
        expect(screen.queryByLabelText("Reorder AAAA")).not.toBeInTheDocument();
      });
    });
  });

  test("the shortcuts dialog still lists the full set", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();
      await user.keyboard("?");

      {
        const dialog = await screen.findByRole("dialog", {
          name: "Keyboard shortcuts",
        });

        assertShortcutDialogContent(dialog);
        assertShortcutDialogColumns(dialog);
      }
    });
  });

  test("the footer surfaces the manual-order save while reordering", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const resolveSave = deferReorderSave(),
        { container } = renderTable(),
        handle = await screen.findByLabelText("Reorder AAAA"),
        targetRow = rowFor(container, "CCCC");

      dragRowToRow(handle, targetRow);

      await expect(
        screen.findByText("Saving manual order..."),
      ).resolves.toBeInTheDocument();

      // The rail stays painted for the length of the save: the grips are still
      // On screen, they have only stopped accepting a drop. Unmounting them here
      // Would blank the reorder rail on every reorder.
      expectDisabledDragHandles(container);

      act(() => {
        resolveSave({ notes: collectionNotes });
      });

      await waitFor(() => {
        expect(
          screen.queryByText("Saving manual order..."),
        ).not.toBeInTheDocument();
      });

      expect(
        screen.getByText(/Drag the handle or press Alt\+Up\/Down to reorder/),
      ).toBeInTheDocument();
    });
  });

  // A filtered view with nothing left has no reorder to point at, so the
  // Footer must drop the blocker instead of instructing a no-op.
  test("the footer drops the reorder blocker when no row is left", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await chooseFilterField(user, "Denomination");
      await user.type(
        screen.getByRole("searchbox", { name: "Filter Denomination" }),
        "ZZZZ{Enter}",
      );

      await screen.findByText("No notes match the active filters.");

      expect(
        screen.queryByText(/Clear filters to reorder/),
      ).not.toBeInTheDocument();

      // The table stretches to centre the message only once both the urgent and
      // Deferred row lists are empty, so stale deferred rows are never stretched.
      await waitFor(() => {
        expect(document.querySelector(".table-scroll-content")).toHaveClass(
          "is-empty-view",
        );
      });
    });
  });

  test("the footer names the sort when the grips are hidden", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "Company" }));

      await expect(
        screen.findByText(/Sort by # ascending to reorder/),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByText(/Drag the handle or press Alt\+Up\/Down to reorder/),
      ).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Reorder AAAA")).not.toBeInTheDocument();
    });
  });
});
