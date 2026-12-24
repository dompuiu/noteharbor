import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import bulkTagsSupport from "./notes-table.bulk-tags.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

const { addTagThroughInput, selectRows, tagRow } = bulkTagsSupport,
  TAGS_BAR_LABELS = [
    "Move 1 selected note up",
    "Move 1 selected note down",
    "Move to…",
    "Tags…",
    "Ownership…",
    "Delete",
    "Clear selection",
  ],
  getPanelButton = function getPanelButton(
    panel: LockedHTMLElement,
    name: string,
  ): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
      name,
    });
  },
  getTagInput = function getTagInput(panel: LockedHTMLElement): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(panel)).getByRole(
      "combobox",
      { name: "Add a tag" },
    );
  },
  showTagSuggestions = async function showTagSuggestions(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await user.click(getPanelButton(panel, "Show tag suggestions"));
  },
  expectPanelTagChip = function expectPanelTagChip(
    panel: LockedHTMLElement,
    name: string,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByText(name, {
        selector: ".table-filter-chip-value",
      }),
    ).toBeInTheDocument();
  },
  expectNoPanelTagChip = function expectNoPanelTagChip(
    panel: LockedHTMLElement,
    name: string,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).queryByText(name, {
        selector: ".table-filter-chip-value",
      }),
    ).not.toBeInTheDocument();
  },
  expectTagSuggestionOptions = async function expectTagSuggestionOptions(
    panel: LockedHTMLElement,
  ): Promise<void> {
    const silverOption = await screen.findByRole("option", {
      name: /Silver/,
    });

    expect(silverOption).toHaveTextContent("1/3");
    await expect(
      screen.findByRole("option", { name: /Gold/ }),
    ).resolves.toBeInTheDocument();
    expect(getPanelButton(panel, "Show tag suggestions")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
  expectHoardStaged = function expectHoardStaged(
    panel: LockedHTMLElement,
  ): void {
    expectPanelTagChip(panel, "Hoard");

    expect(getPanelButton(panel, "Apply to 1 note")).toBeEnabled();
  },
  expectHoardRemoved = function expectHoardRemoved(
    panel: LockedHTMLElement,
  ): void {
    expect(getPanelButton(panel, "Undo removal of Hoard")).toBeInTheDocument();

    expectNoPanelTagChip(panel, "Hoard");
  },
  expectUndoRemovalAbsent = function expectUndoRemovalAbsent(
    panel: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).queryByRole("button", {
        name: "Undo removal of Hoard",
      }),
    ).not.toBeInTheDocument();
  },
  expectUpdatedRow = function expectUpdatedRow(
    container: LockedHTMLElement,
  ): void {
    const row = [
      ...container.querySelectorAll(":scope tbody tr.table-row-link"),
    ].find((entry: LockedElement) => entry.textContent.includes("AAAA"));

    expect(row).toBeDefined();

    if (!row) {
      throw new Error("missing AAAA row");
    }

    expect(row.textContent).toContain("Gold");
    expect(row.textContent).not.toContain("Silver");
  },
  stageSilverRemovalAndGold = async function stageSilverRemovalAndGold(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    const input = getTagInput(panel);
    await user.click(
      getPanelButton(panel, "Remove Silver from the selected notes"),
    );
    await user.type(input, "Gold");
    await user.keyboard("{Enter}");
  },
  selectNotesAndExpectTagsBar = async function selectNotesAndExpectTagsBar(
    user: UserEvent,
  ): Promise<void> {
    await selectRows(user, ["AAAA"]);
    const bar = screen.getByRole("region", { name: "Selection actions" }),
      labels = within(bar)
        .getAllByRole("button")
        .map(
          (button: LockedHTMLElement) =>
            button.getAttribute("aria-label") ?? button.textContent,
        ),
      tagsButton = within(bar).getByRole("button", { name: "Tags…" });

    expect(labels).toStrictEqual(TAGS_BAR_LABELS);
    expect(tagsButton).toHaveAttribute("aria-haspopup", "dialog");
    expect(tagsButton).toHaveAttribute("aria-expanded", "false");
  },
  expectCoverageCountsForAllNotesSelection =
    function expectCoverageCountsForAllNotesSelection(
      panel: LockedHTMLElement,
    ): void {
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText(
          "3 selected notes · staged changes apply together",
        ),
      ).toBeInTheDocument();

      const hoard = tagRow(panel, "Hoard");

      expect(hoard).toHaveTextContent("Hoard");
      expect(hoard).toHaveTextContent("3/3");
      expect(within(hoard).getByText("3/3")).toHaveClass("is-all");
      expect(tagRow(panel, "Silver")).toHaveTextContent("1/3");
    },
  expectForSaleCoverage = function expectForSaleCoverage(
    panel: LockedHTMLElement,
  ): void {
    expect(tagRow(panel, "For sale")).toHaveTextContent("1/3");
  },
  expectTagSuggestionsOpenWithCoverage =
    async function expectTagSuggestionsOpenWithCoverage(
      user: UserEvent,
      panel: LockedHTMLElement,
    ): Promise<void> {
      const input = getTagInput(panel);

      expect(input).toHaveFocus();

      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).not.toBeInTheDocument();

      await showTagSuggestions(user, panel);
      await expectTagSuggestionOptions(panel);
    },
  stageHoardAndSwitchToRemoval = async function stageHoardAndSwitchToRemoval(
    user: UserEvent,
    panel: LockedHTMLElement,
    input: LockedHTMLElement,
  ): Promise<void> {
    await addTagThroughInput(user, input);
    expectHoardStaged(panel);

    await user.click(
      getPanelButton(panel, "Remove Hoard from the selected notes"),
    );
    expectHoardRemoved(panel);

    await addTagThroughInput(user, input);
    expectUndoRemovalAbsent(panel);

    await user.type(domTypeGuards.requireElement(input), "Brand New");
  },
  stageRemovalAndGold = async function stageRemovalAndGold(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await stageSilverRemovalAndGold(user, panel);
  },
  expectBulkTagsApplied = async function expectBulkTagsApplied(
    container: LockedHTMLElement,
  ): Promise<void> {
    await expect(
      screen.findByText("Tags updated on 2 notes"),
    ).resolves.toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Tags" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select AAAA" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Select CCCC" })).toBeChecked();

    await waitFor(() => {
      expectUpdatedRow(container);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Tags…" })).toHaveFocus();
    });
  },
  stageFailedApply = async function stageFailedApply(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await stageSilverRemovalAndGold(user, panel);
    await user.click(getPanelButton(panel, "Apply to 1 note"));
  },
  expectFailedApplyKeepsStagedState =
    function expectFailedApplyKeepsStagedState(panel: LockedHTMLElement): void {
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText(
          "Tags could not be saved.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();

      expectPanelTagChip(panel, "Gold");

      expect(
        getPanelButton(panel, "Undo removal of Silver"),
      ).toBeInTheDocument();
      expect(getPanelButton(panel, "Apply to 1 note")).toBeEnabled();
    },
  bulkTagsPanelSupport = {
    expectBulkTagsApplied,
    expectCoverageCountsForAllNotesSelection,
    expectFailedApplyKeepsStagedState,
    expectForSaleCoverage,
    expectTagSuggestionsOpenWithCoverage,
    selectNotesAndExpectTagsBar,
    stageFailedApply,
    stageHoardAndSwitchToRemoval,
    stageRemovalAndGold,
  };

export default bulkTagsPanelSupport;
