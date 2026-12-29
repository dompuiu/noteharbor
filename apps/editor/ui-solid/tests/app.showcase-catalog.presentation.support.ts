import { screen, waitFor, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogSupportModule from "./app.showcase-catalog.support";
import { expect } from "vitest";

const { updateNode } = apiModule,
  { PICKER_NOTE, PRESENTATION_NOTE_NODE_ID } = catalogFixturesModule,
  { noteCard } = catalogSupportModule,
  expectFullToolbarAndFilters = function expectFullToolbarAndFilters(
    container: LockedHTMLElement,
  ): void {
    expect(container.querySelector(".showcase-filter-bar")).not.toBeNull();
    expect(
      container.querySelector(
        ":scope .showcase-filter-bar .showcase-photo-size-control",
      ),
    ).not.toBeNull();
    expect(
      screen.getByRole("group", { name: "Card filters" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All (2)" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Owned (1)" }),
    ).toBeInTheDocument();
  },
  expectPresentationOnlyFilterControls =
    function expectPresentationOnlyFilterControls(): void {
      expect(
        screen.getByRole("button", { name: "Seen (1)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Unseen (0)" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("progressbar", { name: "Owned cards" }),
      ).toHaveAttribute("aria-valuemax", "2");
      expect(
        screen.getByRole("group", { name: "Card layout" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Slideshow" })).toBeEnabled();
    },
  expectPresentationOnlyCards = function expectPresentationOnlyCards(
    container: LockedHTMLElement,
  ): void {
    expect(noteCard("Pick 22a · 1917 · 1 leu")).toBeInTheDocument();
    // A note leaf reads as a catalog card even without a placeholder in the
    // Tree: same compact code line and the same ownership footer.
    expect(
      container.querySelector(".showcase-card--catalog.showcase-card--labels"),
    ).not.toBeNull();
    expect(
      noteCard("Pick 22a · 1917 · 1 leu is owned. Mark as not owned"),
    ).toBeInTheDocument();
  },
  openReplaceNoteMenu = async function openReplaceNoteMenu(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: "Actions for 1 leu Pick 22a 1917" }),
    );

    return screen.getByRole("menu", {
      name: "Actions for 1 leu Pick 22a 1917",
    });
  },
  expectReplaceNoteDialogOpened = async function expectReplaceNoteDialogOpened(
    user: UserEvent,
  ): Promise<void> {
    const menu = await openReplaceNoteMenu(user);

    await user.click(
      within(menu).getByRole("menuitem", { name: "Replace with a note…" }),
    );

    await expect(
      screen.findByRole("heading", {
        name: "Replace “Pick 22a · 1917 · 1 leu” with a note",
      }),
    ).resolves.toBeInTheDocument();
  },
  expectOwnNoteNotReplacementCandidate =
    function expectOwnNoteNotReplacementCandidate(): void {
      // The note the card already holds is not a replacement candidate.
      expect(
        screen.queryByRole("checkbox", { name: /1 leu · 1917/ }),
      ).not.toBeInTheDocument();
    },
  choosePickerNoteAndConfirmReplacement =
    async function choosePickerNoteAndConfirmReplacement(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("checkbox", { name: /10 lei · 1921/ }));
      await user.click(
        screen.getByRole("button", { name: "Use selected note" }),
      );
    },
  expectReplacementCompleted =
    async function expectReplacementCompleted(): Promise<void> {
      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(PRESENTATION_NOTE_NODE_ID, {
          note_id: PICKER_NOTE.id,
        });
      });

      await expect(
        screen.findByRole("button", { name: "Pick 25d · 1921 · 10 lei" }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("Note replaced.")).toBeInTheDocument();
    },
  expectEmptyShowcaseChrome = function expectEmptyShowcaseChrome(
    container: LockedHTMLElement,
  ): void {
    expect(container.querySelector(".showcase-filter-bar")).not.toBeNull();
    expect(
      container.querySelector(
        ":scope .showcase-filter-bar .showcase-photo-size-control",
      ),
    ).not.toBeNull();
    expect(
      screen.getByRole("group", { name: "Card layout" }),
    ).toBeInTheDocument();
    // The chips and meter keep their slots so the trailing controls never
    // Slide left on an empty showcase.
    expect(
      screen.getByRole("group", { name: "Card filters" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All (0)" })).toBeInTheDocument();
  },
  expectEmptyShowcaseCountsAndSlideshow =
    function expectEmptyShowcaseCountsAndSlideshow(): void {
      expect(screen.getByText("0 of 0 owned")).toBeInTheDocument();
      // A zero-range bar is decoration, not a progressbar.
      expect(
        screen.queryByRole("progressbar", { name: "Owned cards" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Slideshow" })).toBeDisabled();
    },
  presentationSupport = {
    choosePickerNoteAndConfirmReplacement,
    expectEmptyShowcaseChrome,
    expectEmptyShowcaseCountsAndSlideshow,
    expectFullToolbarAndFilters,
    expectOwnNoteNotReplacementCandidate,
    expectPresentationOnlyCards,
    expectPresentationOnlyFilterControls,
    expectReplaceNoteDialogOpened,
    expectReplacementCompleted,
  };

export default presentationSupport;
