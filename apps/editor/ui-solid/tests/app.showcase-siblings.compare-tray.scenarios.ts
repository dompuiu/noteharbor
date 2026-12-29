import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";

const { getNoteSiblings, updateNode } = apiModule,
  { CURRENT_NOTE_NODE_ID, IN_SHOWCASE_SIBLING, setupTest } = siblingSupport,
  { chip, expectSiblingErrorRetryFlow, openShowcase, openTray } =
    siblingTraySupport,
  selectAndReplaceSibling = async function selectAndReplaceSibling(
    user: UserEvent,
    tray: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(tray)).getByRole("button", {
        name: "Select Pick 23b · 1919 · 2 lei",
      }),
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(tray)).getByRole("button", {
        name: "Replace note",
      }),
    );
  },
  expectReplacementApplied =
    async function expectReplacementApplied(): Promise<void> {
      await expect(
        screen.findByRole("button", { name: "Pick 23b · 1919 · 2 lei" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByText(
          "Replaced Pick 22a · 1917 · 1 leu with Pick 23b · 1919 · 2 lei.",
        ),
      ).toBeInTheDocument();
    },
  undoReplacement = async function undoReplacement(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() => {
      expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
        note_id: 101,
      });
    });
  },
  openNoteActionsMenu = async function openNoteActionsMenu(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", {
        name: "Actions for 1 leu Pick 22a 1917",
      }),
    );
    return screen.getByRole("menu", {
      name: "Actions for 1 leu Pick 22a 1917",
    });
  },
  expectItemMenuAndOpenSiblings = async function expectItemMenuAndOpenSiblings(
    user: UserEvent,
  ): Promise<void> {
    const menu = await openNoteActionsMenu(user);

    expect(
      within(menu).getByRole("menuitem", {
        name: "Replace with a note…",
      }),
    ).toBeInTheDocument();

    await user.click(
      within(menu).getByRole("menuitem", { name: "Siblings (3)…" }),
    );
  },
  replacesInPlaceAndUndoes =
    async function replacesInPlaceAndUndoes(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray();

        await selectAndReplaceSibling(user, tray);

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
            note_id: 201,
          });
        });

        await expectReplacementApplied();
        await undoReplacement(user);
      });
    },
  browseAllNotesOpensPicker =
    async function browseAllNotesOpensPicker(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray();

        await user.click(
          within(tray).getByRole("button", { name: "Browse all notes…" }),
        );

        expect(
          screen.queryByRole("dialog", { name: "Pick 22a · 1917 · 1 leu" }),
        ).not.toBeInTheDocument();
        await expect(
          screen.findByRole("heading", {
            name: "Replace “Pick 22a · 1917 · 1 leu” with a note",
          }),
        ).resolves.toBeInTheDocument();
      });
    },
  itemMenuOffersSiblings =
    async function itemMenuOffersSiblings(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await openShowcase();
        await expectItemMenuAndOpenSiblings(user);

        await expect(
          screen.findByRole("dialog", { name: "Pick 22a · 1917 · 1 leu" }),
        ).resolves.toBeInTheDocument();
      });
    },
  inlineErrorRetriesSiblingFetch =
    async function inlineErrorRetriesSiblingFetch(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNoteSiblings).mockRejectedValueOnce(
          new Error("Siblings are offline."),
        );
        await openShowcase();
        const user = userEvent.setup();

        await user.click(chip());
        await expectSiblingErrorRetryFlow(user);

        expect(getNoteSiblings).toHaveBeenCalledTimes(2);
      });
    },
  allSiblingsInShowcaseLeavesFocus =
    async function allSiblingsInShowcaseLeavesFocus(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNoteSiblings).mockResolvedValue([IN_SHOWCASE_SIBLING]);

        const { tray } = await openTray();

        await waitFor(() => {
          expect(
            within(tray).getByRole("button", {
              name: "Pick 24c · 1920 · 5 lei is in this showcase",
            }),
          ).toBeDisabled();
        });

        expect(tray).toHaveFocus();
      });
    },
  scenarioCases = [
    {
      scenario: replacesInPlaceAndUndoes,
      title: "replaces in place with the selected sibling and undoes it",
    },
    {
      scenario: browseAllNotesOpensPicker,
      title: "browse all notes closes the tray and opens the existing picker",
    },
    {
      scenario: itemMenuOffersSiblings,
      title: "the item menu keeps Replace with a note… and adds Siblings (3)…",
    },
    {
      scenario: inlineErrorRetriesSiblingFetch,
      title: "shows an inline error and retries the sibling fetch",
    },
    {
      scenario: allSiblingsInShowcaseLeavesFocus,
      title: "all siblings already in the showcase leaves focus on the tray",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
