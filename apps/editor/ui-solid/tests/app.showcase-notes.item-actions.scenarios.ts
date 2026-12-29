import { expect, vi } from "vitest";
import { screen, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import showcaseNotesSupport from "./app.showcase-notes.support";

const {
    NOTE_A,
    NOTE_A_ID,
    categoryNode,
    openAddDialog,
    openItemMenu,
    setupTest,
  } = showcaseNotesSupport,
  { getShowcaseTree } = apiModule,
  { makeShowcaseNode } = fixturesModule,
  openItemActionDialog = async function openItemActionDialog(
    user: UserEvent,
    action: string,
  ): Promise<HTMLElement> {
    await user.click(await screen.findByRole("menuitem", { name: action }));
    return screen.findByRole("dialog", { name: "Add to “Summer”" });
  },
  expectDialogTabs = function expectDialogTabs(
    dialog: LockedHTMLElement,
    tab: string,
  ): void {
    for (const name of ["Notes", "Placeholder", "Grouping"]) {
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("tab", {
          name,
        }),
      ).toHaveAttribute("aria-selected", String(name === tab));
    }
  },
  ordersAddActions = async function ordersAddActions(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      await openItemMenu();

      const labels = within(await screen.findByRole("menu"))
        .getAllByRole("menuitem")
        .map((item: LockedElement) => item.textContent)
        .filter(
          (label: string | null): label is string =>
            label?.startsWith("Add ") === true,
        );

      expect(labels).toStrictEqual([
        "Add note after",
        "Add placeholder after",
        "Add grouping after",
      ]);
    });
  },
  makeAddDialogScenario = function makeAddDialogScenario(
    action: string,
    tab: string,
  ): () => Promise<void> {
    return async (): Promise<void> => {
      await runWithSetupModule(setupTest, async () => {
        const user = await openItemMenu(),
          dialog = await openItemActionDialog(user, action);

        expectDialogTabs(dialog, tab);

        expect(
          within(dialog).getByText(/after the chosen item/),
        ).toBeInTheDocument();
      });
    };
  },
  openingDialogFocusesFilter =
    async function openingDialogFocusesFilter(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { dialog } = await openAddDialog();

        expect(
          within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
        ).toHaveFocus();
      });
    },
  noteAlreadyInNodeShowsAdded =
    async function noteAlreadyInNodeShowsAdded(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue({
          nodes: [
            categoryNode([
              makeShowcaseNode({ id: 40, note: NOTE_A, note_id: NOTE_A_ID }),
            ]),
          ],
          showcase_id: 1,
        });

        const { dialog } = await openAddDialog(),
          checkbox = within(dialog).getByRole("checkbox", {
            name: /1 leu · 1917/,
          });

        expect(checkbox).toBeDisabled();
        expect(within(dialog).getByText("Added")).toBeInTheDocument();
      });
    },
  actionCases = [
    {
      scenario: ordersAddActions,
      title: "orders the add actions notes, placeholder, then grouping",
    },
    {
      scenario: makeAddDialogScenario("Add note after", "Notes"),
      title: "Add note after opens the dialog on the Notes tab",
    },
    {
      scenario: makeAddDialogScenario("Add placeholder after", "Placeholder"),
      title: "Add placeholder after opens the dialog on the Placeholder tab",
    },
    {
      scenario: makeAddDialogScenario("Add grouping after", "Grouping"),
      title: "Add grouping after opens the dialog on the Grouping tab",
    },
  ],
  focusCases = [
    {
      scenario: openingDialogFocusesFilter,
      title: "opening the dialog moves focus to the filter",
    },
  ],
  addedNoteCases = [
    {
      scenario: noteAlreadyInNodeShowsAdded,
      title: "shows added and its checkbox is disabled",
    },
  ],
  scenarios = { actionCases, addedNoteCases, focusCases };

export default scenarios;
