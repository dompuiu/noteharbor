import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import bulkTagsSupport from "./notes-table.bulk-tags.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

const { addTagThroughInput, selectRows, tagRow } = bulkTagsSupport,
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

    expect(labels).toStrictEqual([
      "Move 1 selected note up",
      "Move 1 selected note down",
      "Move to…",
      "Tags…",
      "Ownership…",
      "Delete",
      "Clear selection",
    ]);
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
      {
        const input = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
          "combobox",
          {
            name: "Add a tag",
          },
        );

        expect(input).toHaveFocus();
      }

      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).not.toBeInTheDocument();

      await user.click(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Show tag suggestions",
        }),
      );
      const silverOption = await screen.findByRole("option", {
        name: /Silver/,
      });

      expect(silverOption).toHaveTextContent("1/3");
      await expect(
        screen.findByRole("option", { name: /Gold/ }),
      ).resolves.toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Show tag suggestions",
        }),
      ).toHaveAttribute("aria-expanded", "true");
    },
  stageHoardAndSwitchToRemoval = async function stageHoardAndSwitchToRemoval(
    user: UserEvent,
    panel: LockedHTMLElement,
    input: LockedHTMLElement,
  ): Promise<void> {
    await addTagThroughInput(user, input);

    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByText("Hoard", {
        selector: ".table-filter-chip-value",
      }),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Apply to 1 note",
      }),
    ).toBeEnabled();

    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Remove Hoard from the selected notes",
      }),
    );

    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Undo removal of Hoard",
      }),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).queryByText("Hoard", {
        selector: ".table-filter-chip-value",
      }),
    ).not.toBeInTheDocument();

    await addTagThroughInput(user, input);

    expect(
      within(domTypeGuards.requireHTMLElement(panel)).queryByRole("button", {
        name: "Undo removal of Hoard",
      }),
    ).not.toBeInTheDocument();

    await user.type(domTypeGuards.requireElement(input), "Brand New");
  },
  stageRemovalAndGold = async function stageRemovalAndGold(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Remove Silver from the selected notes",
      }),
    );
    const input = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
      "combobox",
      {
        name: "Add a tag",
      },
    );
    await user.type(input, "Gold");
    await user.keyboard("{Enter}");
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
      const row = [
        ...container.querySelectorAll(":scope tbody tr.table-row-link"),
      ].find((entry: LockedElement) => entry.textContent.includes("AAAA"));

      expect(row).toBeDefined();

      if (!row) {
        throw new Error("missing AAAA row");
      }

      expect(row.textContent).toContain("Gold");
      expect(row.textContent).not.toContain("Silver");
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Tags…" })).toHaveFocus();
    });
  },
  stageFailedApply = async function stageFailedApply(
    user: UserEvent,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Remove Silver from the selected notes",
      }),
    );
    const input = within(domTypeGuards.requireHTMLElement(panel)).getByRole(
      "combobox",
      {
        name: "Add a tag",
      },
    );
    await user.type(input, "Gold");
    await user.keyboard("{Enter}");
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Apply to 1 note",
      }),
    );
  },
  expectFailedApplyKeepsStagedState =
    function expectFailedApplyKeepsStagedState(panel: LockedHTMLElement): void {
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText(
          "Tags could not be saved.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByText("Gold", {
          selector: ".table-filter-chip-value",
        }),
      ).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Undo removal of Silver",
        }),
      ).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
          name: "Apply to 1 note",
        }),
      ).toBeEnabled();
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
