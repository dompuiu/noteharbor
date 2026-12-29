import { expect, vi } from "vitest";
import { screen, within } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";

const { getNoteSiblings } = apiModule,
  {
    CURRENT,
    CURRENT_NOTE_ID,
    CURRENT_NOTE_NODE_ID,
    IN_SHOWCASE_SIBLING_NODE_ID,
    OTHER_NOTE_ID,
    OWNED_SIBLING,
    SEEN_SIBLING,
    categoryNode,
    note,
    noteNode,
    setupTest,
    siblingTree,
  } = siblingSupport,
  { cardButton, chip, openShowcase, openTray } = siblingTraySupport,
  zeroSiblingTree = [
    categoryNode([
      noteNode(CURRENT_NOTE_NODE_ID, CURRENT, { siblingCount: 0 }),
      noteNode(IN_SHOWCASE_SIBLING_NODE_ID, note(OTHER_NOTE_ID), {
        position: 2,
      }),
    ]),
  ],
  expectTraySiblingSummary = function expectTraySiblingSummary(
    tray: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(tray)).getByText(
        "3 siblings · 2 available · 1 already in this showcase",
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(tray)).getAllByText("Alpha")
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(domTypeGuards.requireHTMLElement(tray)).getByText("A.1"),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(tray)).getByText("66 EPQ PMG"),
    ).toBeInTheDocument();
  },
  chipReadsThreeSiblings =
    async function chipReadsThreeSiblings(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        await openShowcase();

        expect(chip()).toHaveTextContent("3 siblings");
        expect(cardButton()).not.toContainElement(chip());
      });
    },
  chipReadsOneSibling = async function chipReadsOneSibling(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      await openShowcase(siblingTree(1));

      expect(
        screen.getByRole("button", { name: /^Show 1 sibling note/ }),
      ).toHaveTextContent("1 sibling");
    });
  },
  chipAbsentWithZeroCount =
    async function chipAbsentWithZeroCount(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        await openShowcase(zeroSiblingTree);

        expect(
          screen.queryByRole("button", {
            name: /sibling notes? with the same/,
          }),
        ).not.toBeInTheDocument();
      });
    },
  trayOpensWithFreshSiblings =
    async function trayOpensWithFreshSiblings(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray } = await openTray();

        expect(getNoteSiblings).toHaveBeenCalledWith(CURRENT_NOTE_ID);

        expectTraySiblingSummary(tray);
      });
    },
  trayListsChoices = async function trayListsChoices(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray(),
        trayView = within(domTypeGuards.requireHTMLElement(tray));

      expect(trayView.getByText("Current note")).toBeInTheDocument();
      expect(
        trayView.getByRole("button", {
          name: "Select Pick 23b · 1919 · 2 lei",
        }),
      ).toBeInTheDocument();
      expect(
        trayView.getByRole("button", {
          name: "Select Pick 25d · 1921 · 10 lei",
        }),
      ).toBeInTheDocument();
    });
  },
  trayCountFromFetchedList =
    async function trayCountFromFetchedList(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNoteSiblings).mockResolvedValue([
          OWNED_SIBLING,
          SEEN_SIBLING,
        ]);

        const { tray } = await openTray();

        expect(
          within(domTypeGuards.requireHTMLElement(tray)).getByText(
            "2 siblings · 2 available",
          ),
        ).toBeInTheDocument();
      });
    },
  trayMarksInShowcaseSibling =
    async function trayMarksInShowcaseSibling(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray } = await openTray(),
          here = within(domTypeGuards.requireHTMLElement(tray)).getByRole(
            "button",
            {
              name: "Pick 24c · 1920 · 5 lei is in this showcase",
            },
          );

        expect(here).toBeDisabled();
        expect(here).toHaveTextContent("In this showcase");
      });
    },
  chipCases = [
    {
      scenario: chipReadsThreeSiblings,
      title: "reads 3 siblings and sits outside the card's primary button",
    },
    {
      scenario: chipReadsOneSibling,
      title: "reads 1 sibling in the singular",
    },
    {
      scenario: chipAbsentWithZeroCount,
      title: "is absent when the count is zero or missing",
    },
  ],
  trayCases = [
    {
      scenario: trayOpensWithFreshSiblings,
      title: "opens from the chip with the current note and fresh siblings",
    },
    {
      scenario: trayListsChoices,
      title: "lists the current note and the available sibling choices",
    },
    {
      scenario: trayCountFromFetchedList,
      title: "the header count comes from the fetched list, not the tree",
    },
    {
      scenario: trayMarksInShowcaseSibling,
      title: "marks a sibling already in this showcase and disables it",
    },
  ],
  scenarios = { chipCases, trayCases };

export default scenarios;
