import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import chromeAssertionsModule from "./notes-table.chrome.assertions";
import chromeSupportModule from "./notes-table.chrome.support";
import domTypeGuards from "../../src/lib/dom-guards";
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
  } = chromeAssertionsModule,
  expectFooterKeyGroups = function expectFooterKeyGroups(
    keys: LockedHTMLElement,
  ): void {
    expect(keys).toHaveTextContent("to browse");
    expect(keys).toHaveTextContent("shortcuts");
    expect(
      within(domTypeGuards.requireHTMLElement(keys)).getByText("?"),
    ).toBeInTheDocument();
  },
  footerHintAndKeys = function footerHintAndKeys(): {
    readonly hint: HTMLElement;
    readonly keys: LockedHTMLElement;
  } {
    // The hint is a list of segments sharing one band: each instruction keeps
    // Its own node so a narrow window can stack them without clipping.
    const hint = screen.getByText(
        /Drag the handle or press Alt\+Up\/Down to reorder/,
      ),
      keys = requireElement(
        hint.closest<HTMLElement>(".table-footer-keys"),
        "footer keys",
      );
    return { hint, keys };
  },
  runFooterCopyTest = async function runFooterCopyTest(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");
    // The old toolbar sentence is gone.
    assertLegacyToolbarCopyGone();
    const { hint, keys } = footerHintAndKeys();

    expect(hint).toHaveTextContent(
      "Drag the handle or press Alt+Up/Down to reorder",
    );

    // The footer names all three key groups: the row keys, the pan pair and
    // The shortcuts key.
    expectFooterKeyGroups(keys);
  },
  expectShortcutDialog = async function expectShortcutDialog(): Promise<void> {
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
  },
  finishManualOrderSave = async function finishManualOrderSave(
    resolveSave: ReturnType<typeof deferReorderSave>,
  ): Promise<void> {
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
  },
  runManualOrderSaveTest =
    async function runManualOrderSaveTest(): Promise<void> {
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
      await finishManualOrderSave(resolveSave);
    },
  filterToNoRows = async function filterToNoRows(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");
    const user = userEvent.setup();
    await chooseFilterField(user, "Denomination");
    await user.type(
      screen.getByRole("searchbox", { name: "Filter Denomination" }),
      "ZZZZ{Enter}",
    );
    await screen.findByText("No notes match the active filters.");
  },
  expectNoRowsFooterKeys = function expectNoRowsFooterKeys(
    keys: LockedHTMLElement,
  ): void {
    // No rows means no arrow targets, so the hint keeps the one key that can
    // Still do something.
    expect(keys.textContent).not.toContain("to browse");
    expect(keys.textContent).toContain("shortcuts");
    expect(
      within(domTypeGuards.requireHTMLElement(keys)).getByText("?"),
    ).toBeInTheDocument();
  },
  runFooterNoRowsTest = async function runFooterNoRowsTest(): Promise<void> {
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

      expectNoRowsFooterKeys(keys);
    }
  },
  runFooterSummaryTest = async function runFooterSummaryTest(): Promise<void> {
    const { container } = renderTable();
    await screen.findByText("AAAA");
    // The sentence is the visible line again, in the band below the card, with
    // The keys on the right; the rail carries the controls only.
    assertFooterSummaryChrome(container);
    assertFooterSummaryOutsideRail(container);
  },
  applyDenominationFilter = async function applyDenominationFilter(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await chooseFilterField(user, "Denomination");
    await user.type(
      screen.getByRole("searchbox", { name: "Filter Denomination" }),
      "AAAA{Enter}",
    );
  },
  runFooterSummaryUpdateTest =
    async function runFooterSummaryUpdateTest(): Promise<void> {
      renderTable();
      await screen.findByText("AAAA");
      const user = userEvent.setup();
      await applyDenominationFilter(user);

      await expect(
        screen.findByText("Showing 1 of 3 notes · sorted by # ascending"),
      ).resolves.toBeVisible();

      await user.click(screen.getByRole("button", { name: "Company" }));
      await screen.findByText(
        "Showing 1 of 3 notes · sorted by Company ascending",
      );
    },
  runFooterBlockerTest = async function runFooterBlockerTest(): Promise<void> {
    renderTable();
    await screen.findByText("AAAA");
    const user = userEvent.setup();
    await applyDenominationFilter(user);

    await expect(
      screen.findByText(/Clear filters to reorder/),
    ).resolves.toBeInTheDocument();
    expect(
      screen.queryByText(/Drag the handle or press Alt\+Up\/Down to reorder/),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Reorder AAAA")).not.toBeInTheDocument();
  },
  runFooterEmptyViewTest =
    async function runFooterEmptyViewTest(): Promise<void> {
      await filterToNoRows();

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
    },
  runFooterSortBlockerTest =
    async function runFooterSortBlockerTest(): Promise<void> {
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
    },
  registerRootTestsOne = function registerRootTestsOne(): void {
    test("moves the reorder and shortcut instructions from the toolbar to the table foot", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFooterCopyTest);
    });

    test("the shortcuts dialog still lists the full set", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, expectShortcutDialog);
    });

    test("the footer surfaces the manual-order save while reordering", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runManualOrderSaveTest);
    });
  },
  registerRootTestsTwo = function registerRootTestsTwo(): void {
    test("the footer drops the reorder blocker when no row is left", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFooterEmptyViewTest);
    });

    test("the footer names the sort when the grips are hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFooterSortBlockerTest);
    });
  },
  registerFooterTestsOne = function registerFooterTestsOne(): void {
    test("the footer stops offering the arrow keys when nothing matched", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFooterNoRowsTest);
    });

    test("the footer carries the view summary and the keys", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFooterSummaryTest);
    });
  },
  registerFooterTestsTwo = function registerFooterTestsTwo(): void {
    test("the footer summary follows the filter and the sort", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFooterSummaryUpdateTest);
    });

    test("the footer names the blocker when the grips are hidden", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFooterBlockerTest);
    });
  },
  chromeCases = {
    registerFooterTestsOne,
    registerFooterTestsTwo,
    registerRootTestsOne,
    registerRootTestsTwo,
  };

export default chromeCases;
