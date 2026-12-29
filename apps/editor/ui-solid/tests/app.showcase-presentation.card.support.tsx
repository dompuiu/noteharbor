/* oxlint-disable eslint/sort-imports -- The app showcase-presentation card support suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import {
  fireEvent,
  screen,
  waitFor,
  within,
} from "./support/solid-testing-library";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import userEvent from "@testing-library/user-event";

const { renderAt, required } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  expectCardFront = function expectCardFront(card: LockedHTMLElement): void {
    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(
      within(domTypeGuards.requireHTMLElement(card)).getByRole("img"),
    ).toHaveAttribute("src", "/api/images/notes/100/front.jpg?v=rev-100");
  },
  expectCardBack = function expectCardBack(card: LockedHTMLElement): void {
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(
      within(domTypeGuards.requireHTMLElement(card)).getByRole("img"),
    ).toHaveAttribute("src", "/api/images/notes/100/back.jpg?v=rev-100");
  },
  hoverAndAssertFlipControl = async function hoverAndAssertFlipControl(
    card: LockedHTMLElement,
  ): Promise<void> {
    await userEvent.hover(domTypeGuards.requireElement(card));

    const flip = card.querySelector(".showcase-card-flip");

    expect(flip).not.toBeNull();

    await userEvent.click(required(flip));
  },
  flipCardWithPointer = async function flipCardWithPointer(
    card: LockedHTMLElement,
  ): Promise<void> {
    await userEvent.hover(domTypeGuards.requireElement(card));
    await userEvent.click(
      required(card.querySelector<HTMLElement>(".showcase-card-flip")),
    );
  },
  focusAndExpectFrontOnly = function focusAndExpectFrontOnly(
    card: LockedHTMLElement,
  ): void {
    act(() => {
      card.focus();
    });

    expect(card.querySelector(".showcase-card-flip")).not.toBeNull();

    expectCardFront(card);
  },
  expectBlurReturnsFront = function expectBlurReturnsFront(
    card: LockedHTMLElement,
  ): void {
    fireEvent.keyDown(domTypeGuards.requireElement(card), {
      key: "ArrowRight",
      shiftKey: true,
    });
    act(() => {
      card.blur();
    });
    expectCardFront(card);
  },
  openPreviewAtBack = async function openPreviewAtBack(
    card: LockedHTMLElement,
  ): Promise<void> {
    fireEvent.click(domTypeGuards.requireElement(card));
    await screen.findByRole("heading", { name: "1 leu, 1917" });
    fireEvent.click(screen.getByRole("button", { name: "Show next image" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  },
  openSubPreview = async function openSubPreview(): Promise<void> {
    renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

    const subNote = await screen.findByRole("button", {
      name: "1930 · 10 lei",
    });
    fireEvent.click(subNote);
    await screen.findByRole("heading", { name: "10 lei, 1930" });
  },
  cardSupport = {
    expectBlurReturnsFront,
    expectCardBack,
    expectCardFront,
    flipCardWithPointer,
    focusAndExpectFrontOnly,
    hoverAndAssertFlipControl,
    openPreviewAtBack,
    openSubPreview,
  };

export default cardSupport;
