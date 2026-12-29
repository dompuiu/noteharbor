/* oxlint-disable eslint/sort-imports -- The app showcase-siblings keyboard scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { waitFor, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";

interface TrayWalkButtons {
  readonly currentPhoto: LockedHTMLElement;
  readonly owned: LockedHTMLElement;
  readonly seen: LockedHTMLElement;
}

const { updateNode } = apiModule,
  { CURRENT_NOTE_NODE_ID, setupTest } = siblingSupport,
  {
    expectSelectedSiblingWalk,
    openTray,
    pressKeyAndExpectFocus,
    selectFirstSiblingAndFocusReplace,
    waitForFirstSiblingFocus,
  } = siblingTraySupport,
  focusAndPressKey = async function focusAndPressKey(
    user: UserEvent,
    element: LockedHTMLElement,
    key: string,
  ): Promise<void> {
    act(() => {
      element.focus();
    });
    await user.keyboard(key);
  },
  trayButton = function trayButton(
    tray: LockedHTMLElement,
    name: string,
  ): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(tray)).getByRole("button", {
      name,
    });
  },
  findTrayWalkButtons = function findTrayWalkButtons(
    tray: LockedHTMLElement,
  ): TrayWalkButtons {
    return {
      currentPhoto: trayButton(tray, "View images of the current note"),
      owned: trayButton(tray, "Select Pick 23b · 1919 · 2 lei"),
      seen: trayButton(tray, "Select Pick 25d · 1921 · 10 lei"),
    };
  },
  walkAvailableSiblingStops = async function walkAvailableSiblingStops(
    user: UserEvent,
    stops: TrayWalkButtons,
  ): Promise<void> {
    await waitFor(() => {
      expect(stops.owned).toHaveFocus();
    });

    // The in-showcase sibling sits between these two and is not a stop.
    await pressKeyAndExpectFocus(user, "{ArrowRight}", stops.seen);
    await pressKeyAndExpectFocus(user, "{j}", stops.seen);
    await pressKeyAndExpectFocus(user, "{ArrowLeft}", stops.owned);
    // Left from the first sibling reaches the pinned Note for comparison.
    await pressKeyAndExpectFocus(user, "{k}", stops.currentPhoto);
    await pressKeyAndExpectFocus(user, "{End}", stops.seen);
    await pressKeyAndExpectFocus(user, "{Home}", stops.currentPhoto);
  },
  findTrayFooterButtons = function findTrayFooterButtons(
    tray: LockedHTMLElement,
  ): {
    readonly cancel: LockedHTMLElement;
    readonly currentPhoto: LockedHTMLElement;
    readonly last: LockedHTMLElement;
  } {
    return {
      cancel: trayButton(tray, "Cancel"),
      currentPhoto: trayButton(tray, "View images of the current note"),
      last: trayButton(tray, "Select Pick 25d · 1921 · 10 lei"),
    };
  },
  commitSiblingReplacement = async function commitSiblingReplacement(
    replace: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Enter}");

    expect(replace).toBeEnabled();

    await waitFor(() => {
      expect(replace).toHaveFocus();
    });
    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
        note_id: 201,
      });
    });
  },
  opensOnFirstSibling = async function opensOnFirstSibling(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray();

      await waitForFirstSiblingFocus(tray);
    });
  },
  arrowsWalkAvailableSiblings =
    async function arrowsWalkAvailableSiblings(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray();

        await walkAvailableSiblingStops(user, findTrayWalkButtons(tray));
      });
    },
  arrowsEnterFilmstripFromFooter =
    async function arrowsEnterFilmstripFromFooter(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          { cancel, currentPhoto, last } = findTrayFooterButtons(tray);

        await waitForFirstSiblingFocus(tray);
        await focusAndPressKey(user, cancel, "{ArrowLeft}");

        expect(last).toHaveFocus();

        await focusAndPressKey(user, cancel, "{ArrowDown}");

        expect(currentPhoto).toHaveFocus();
      });
    },
  enterSelectsThenReplaceCommits =
    async function enterSelectsThenReplaceCommits(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          replace = await selectFirstSiblingAndFocusReplace(tray, user);

        // Arrows from the footer return to the selected card without losing the
        // Pick, then keep walking from there.
        await user.keyboard("{ArrowRight}");
        await expectSelectedSiblingWalk(tray, user);
        await commitSiblingReplacement(replace, user);
      });
    },
  spaceSelectsFocusedSibling =
    async function spaceSelectsFocusedSibling(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          replace = within(tray).getByRole("button", { name: "Replace note" });

        await waitForFirstSiblingFocus(tray);
        await user.keyboard(" ");

        expect(replace).toBeEnabled();

        await waitFor(() => {
          expect(replace).toHaveFocus();
        });
      });
    },
  scenarioCases = [
    {
      scenario: opensOnFirstSibling,
      title: "opens with focus on the first available sibling",
    },
    {
      scenario: arrowsWalkAvailableSiblings,
      title:
        "arrows walk the available siblings, skip in-showcase cards, and reach the pinned note",
    },
    {
      scenario: arrowsEnterFilmstripFromFooter,
      title: "arrows enter the filmstrip from the footer at the walking end",
    },
    {
      scenario: enterSelectsThenReplaceCommits,
      title: "enter selects the focused sibling, then Replace note commits it",
    },
    {
      scenario: spaceSelectsFocusedSibling,
      title: "space selects the focused sibling too",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
