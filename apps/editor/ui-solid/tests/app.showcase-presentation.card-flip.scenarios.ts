/* oxlint-disable eslint/sort-imports -- The app showcase-presentation card-flip scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { fireEvent, within } from "./support/solid-testing-library";
import cardSupport from "./app.showcase-presentation.card.support";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";
import presentationSupport from "./app.showcase-presentation.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    expectBlurReturnsFront,
    expectCardBack,
    expectCardFront,
    flipCardWithPointer,
    focusAndExpectFrontOnly,
    hoverAndAssertFlipControl,
  } = cardSupport,
  { openWithNote, setupTest } = presentationSupport,
  expectCardFrontImage = function expectCardFrontImage(
    card: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(card)).getByRole("img"),
    ).toHaveAttribute("src", "/api/images/notes/100/front.jpg?v=rev-100");
  },
  hoverRevealsFlipControl =
    async function hoverRevealsFlipControl(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        expect(card.querySelector(".showcase-card-flip")).toBeNull();

        await userEvent.hover(card);

        expect(card.querySelector(".showcase-card-flip")).not.toBeNull();

        expectCardFrontImage(card);

        await userEvent.unhover(domTypeGuards.requireElement(card));

        expectCardFrontImage(card);
      });
    },
  blurAndExpectFront = function blurAndExpectFront(
    card: LockedHTMLElement,
  ): void {
    act(() => {
      card.blur();
    });

    expectCardFront(card);
  },
  flipAndBlurBackToFront = async function flipAndBlurBackToFront(
    card: LockedHTMLElement,
  ): Promise<void> {
    await hoverAndAssertFlipControl(card);

    expectCardBack(card);

    // Moving the pointer out returns to the front as well.
    await userEvent.unhover(domTypeGuards.requireElement(card));

    expectCardFront(card);

    await flipCardWithPointer(card);

    expect(card).toHaveAttribute("aria-pressed", "true");

    blurAndExpectFront(card);
  },
  flipShowsBackUntilFocusLeaves =
    async function flipShowsBackUntilFocusLeaves(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        await flipAndBlurBackToFront(card);
      });
    },
  focusNeverFlips = async function focusNeverFlips(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();

      focusAndExpectFrontOnly(card);

      fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

      expectCardBack(card);

      // The chord flips instead of moving card focus to a neighbour.
      expect(card).toHaveFocus();

      fireEvent.keyDown(card, { ctrlKey: true, key: "ArrowLeft" });

      expect(card).toHaveAttribute("aria-pressed", "false");

      expectBlurReturnsFront(card);
    });
  },
  scenarioCases = [
    {
      scenario: hoverRevealsFlipControl,
      title: "hovering reveals the flip control but keeps the front",
    },
    {
      scenario: flipShowsBackUntilFocusLeaves,
      title: "clicking the flip control shows the back until focus leaves",
    },
    {
      scenario: focusNeverFlips,
      title: "focusing never flips; shift/ctrl + arrows flip and blur returns",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
