import { screen, waitFor, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";

const { updateNote } = apiModule,
  { OWNED_NOTE, SEEN_NOTE } = catalogFixturesModule,
  waitForOwnedUpdate = async function waitForOwnedUpdate(): Promise<void> {
    await waitFor(() => {
      expect(updateNote).toHaveBeenCalledWith(
        OWNED_NOTE.id,
        expect.objectContaining({ owned: false }),
        1,
      );
    });
  },
  clickOwnedLabel = async function clickOwnedLabel(
    user: UserEvent,
  ): Promise<void> {
    const label = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
    });

    expect(label).not.toHaveAttribute("aria-haspopup", "menu");

    await user.click(label);
  },
  expectOwnedToggleApplied =
    async function expectOwnedToggleApplied(): Promise<void> {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();

      await waitFor(() => {
        expect(updateNote).toHaveBeenCalledTimes(1);
      });
      await waitForOwnedUpdate();

      // The note leaf's own flag is now seen.
      await expect(
        screen.findByRole("button", {
          name: "Pick 22a · 1917 · 1 leu is seen. Mark as owned",
        }),
      ).resolves.toBeInTheDocument();
    },
  clickUndoAndExpectRestored = async function clickUndoAndExpectRestored(
    user: UserEvent,
  ): Promise<void> {
    const undo = await screen.findByRole("button", { name: "Undo" });

    await user.click(undo);
    await waitFor(() => {
      expect(updateNote).toHaveBeenCalledTimes(2);
    });

    expect(updateNote).toHaveBeenLastCalledWith(
      OWNED_NOTE.id,
      expect.objectContaining({ owned: true }),
      1,
    );
  },
  openReplaceNoteDialogForUnseenShell =
    async function openReplaceNoteDialogForUnseenShell(
      user: UserEvent,
    ): Promise<HTMLElement> {
      await user.click(
        screen.getByRole("button", {
          name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
        }),
      );
      return screen.findByRole("dialog", { name: "Replace note" });
    },
  pickReplacementNoteAndApply = async function pickReplacementNoteAndApply(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: /10 lei/,
      }),
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Use selected note",
      }),
    );
  },
  expectUnreplacedShellErrorState =
    async function expectUnreplacedShellErrorState(): Promise<void> {
      const errors = await screen.findAllByText(
        "The placeholder was not replaced.",
      );

      expect(errors.length).toBeGreaterThan(0);
      expect(
        screen.queryByText("Placeholder replaced with a note."),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Pick 25d · 1921 · 10 lei is unseen. Replace with note",
        }),
      ).toBeInTheDocument();
    },
  openOwnedItemActionsMenu = async function openOwnedItemActionsMenu(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: /^Actions for .*22a/ }),
    );
    return screen.getByRole("menu", { name: /^Actions for .*22a/ });
  },
  expectActionMenuItemsHaveIcons = function expectActionMenuItemsHaveIcons(
    menu: LockedHTMLElement,
  ): void {
    const items = within(domTypeGuards.requireHTMLElement(menu)).getAllByRole(
      "menuitem",
    );

    expect(items.length).toBeGreaterThan(1);

    for (const item of items) {
      expect(item.querySelector("svg")).not.toBeNull();
    }
  },
  clickMarkNotOwnedAndExpectUpdate =
    async function clickMarkNotOwnedAndExpectUpdate(
      user: UserEvent,
      menu: LockedHTMLElement,
    ): Promise<void> {
      const ownership = within(
        domTypeGuards.requireHTMLElement(menu),
      ).getByRole("menuitem", {
        name: "Mark this note as not owned",
      });

      await user.click(ownership);

      await waitForOwnedUpdate();

      await expect(
        screen.findByRole("button", {
          name: "Pick 22a · 1917 · 1 leu is seen. Mark as owned",
        }),
      ).resolves.toBeInTheDocument();
    },
  openOwnedSlideshowAndCheckNotes =
    async function openOwnedSlideshowAndCheckNotes(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("button", { name: "Slideshow" }));

      const slideshow = await screen.findByRole("dialog", { name: "1 leu" });

      expect(within(slideshow).getByText(/1 of 2/)).toBeInTheDocument();
      // The seen note is skipped entirely.
      expect(within(slideshow).queryByText(/5 lei/)).not.toBeInTheDocument();

      await user.click(
        within(slideshow).getByRole("button", { name: "Close slideshow" }),
      );
    },
  clickSeenLeafAndExpectUpdate = async function clickSeenLeafAndExpectUpdate(
    user: UserEvent,
  ): Promise<void> {
    const seenLeaf = screen.getByRole("button", {
      name: "Pick 24c · 1920 · 5 lei is seen. Mark as owned",
    });

    await user.click(seenLeaf);
    await waitFor(() => {
      expect(updateNote).toHaveBeenCalledWith(
        SEEN_NOTE.id,
        expect.objectContaining({ owned: true }),
        1,
      );
    });
  },
  expectSeenLeafManagerMenuState =
    async function expectSeenLeafManagerMenuState(
      user: UserEvent,
    ): Promise<void> {
      await user.click(
        screen.getByRole("button", { name: /Actions for 5 lei/ }),
      );

      const menu = screen.getByRole("menu", { name: /Actions for 5 lei/ });

      expect(
        within(menu).queryByRole("menuitem", { name: /Notes on this entry/ }),
      ).not.toBeInTheDocument();
      expect(
        within(menu).getByRole("menuitem", {
          name: /Mark this note as not owned/,
        }),
      ).toBeInTheDocument();
    },
  cardActions = {
    clickMarkNotOwnedAndExpectUpdate,
    clickOwnedLabel,
    clickSeenLeafAndExpectUpdate,
    clickUndoAndExpectRestored,
    expectActionMenuItemsHaveIcons,
    expectOwnedToggleApplied,
    expectSeenLeafManagerMenuState,
    expectUnreplacedShellErrorState,
    openOwnedItemActionsMenu,
    openOwnedSlideshowAndCheckNotes,
    openReplaceNoteDialogForUnseenShell,
    pickReplacementNoteAndApply,
  };

export default cardActions;
