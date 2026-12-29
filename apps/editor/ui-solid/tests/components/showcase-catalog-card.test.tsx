/* oxlint-disable eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- The showcase-catalog-card test suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "../support/solid-act";
import { fireEvent, render, screen } from "../support/solid-testing-library";
import { describe, expect, test, vi } from "vitest";
import ShowcaseCatalogCard from "../../src/components/showcase-catalog-card";
import showcaseHarnessModule from "./showcase-catalog-card-harness";
import userEvent from "@testing-library/user-event";

const {
    flipCard,
    hoverCardCell,
    hoverRevealCycle,
    note,
    noteNode,
    renderCardWithCellAndFooter,
    renderNoteCardButton,
    requireElement,
    revealFlipControl,
    visibleImage,
  } = showcaseHarnessModule,
  focusCard = function focusCard(card: LockedHTMLElement): void {
    act(() => {
      card.focus();
    });
  },
  getNoteCard = function getNoteCard(): HTMLElement {
    return screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
  },
  renderCardWithOpen = function renderCardWithOpen(
    onOpenNote: () => void,
  ): ReturnType<typeof render> {
    return render(() => (
      <ShowcaseCatalogCard node={noteNode(note())} onOpenNote={onOpenNote} />
    ));
  },
  expectCardFace = function expectCardFace(
    card: LockedHTMLElement,
    source: string,
  ): void {
    expect(visibleImage(card)).toHaveAttribute("src", source);
  },
  expectFlipControlShown = function expectFlipControlShown(
    card: LockedHTMLElement,
    isShown: boolean,
  ): void {
    if (isShown) {
      expect(card.querySelector(".showcase-card-flip")).not.toBeNull();
    } else {
      expect(card.querySelector(".showcase-card-flip")).toBeNull();
    }
  },
  revealCardControl = function revealCardControl(
    card: LockedHTMLElement,
  ): void {
    fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
  },
  hoverScenario = function hoverScenario(): void {
    const card = renderNoteCardButton();

    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(card.querySelector(".showcase-card-flip")).toBeNull();

    expectCardFace(card, "/api/images/notes/101/front.jpg?v=rev-101");

    hoverRevealCycle(card);

    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).toHaveAttribute("aria-pressed", "false");
  },
  focusScenario = function focusScenario(): void {
    render(() => <ShowcaseCatalogCard node={noteNode(note())} />);

    const card = getNoteCard();
    focusCard(card);

    expect(card.querySelector(".showcase-card-flip")).not.toBeNull();
    expect(card).toHaveAttribute("aria-pressed", "false");
  },
  cellScenario = function cellScenario(): void {
    const { card, cell, footer } = renderCardWithCellAndFooter();

    fireEvent.mouseEnter(cell);
    expectFlipControlShown(card, true);
    fireEvent.mouseLeave(cell);
    expectFlipControlShown(card, false);

    act(() => {
      footer.focus();
    });
    expectFlipControlShown(card, true);

    act(() => {
      footer.blur();
    });
    expectFlipControlShown(card, false);
  },
  flipControlScenario = async function flipControlScenario(): Promise<void> {
    const onOpenNote = vi.fn<() => void>(),
      card = renderNoteCardButton({ onOpenNote });

    await revealFlipControl(card);

    expect(onOpenNote).not.toHaveBeenCalled();
    expect(card).toHaveAttribute("aria-pressed", "true");

    expectCardFace(card, "/api/images/notes/101/back.jpg?v=rev-101");

    await flipCard(card);

    expect(card).toHaveAttribute("aria-pressed", "false");

    expectCardFace(card, "/api/images/notes/101/front.jpg?v=rev-101");
  },
  cardClickScenario = async function cardClickScenario(): Promise<void> {
    const onOpenNote = vi.fn<() => void>();
    renderCardWithOpen(onOpenNote);

    {
      const card = getNoteCard();
      revealCardControl(card);
      await userEvent.click(
        requireElement(card.querySelector(".showcase-card-flip")),
      );

      await userEvent.click(card);

      expect(onOpenNote).toHaveBeenCalledWith(
        expect.objectContaining({ id: 20 }),
        "back",
      );
      expect(card).toHaveAttribute("aria-pressed", "true");
    }
  },
  leaveScenario = async function leaveScenario(): Promise<void> {
    const card = renderNoteCardButton();

    hoverCardCell(card);
    await flipCard(card);

    expect(card).toHaveAttribute("aria-pressed", "true");

    fireEvent.mouseLeave(requireElement(card.closest(".showcase-cell")));

    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).not.toHaveFocus();

    expectCardFace(card, "/api/images/notes/101/front.jpg?v=rev-101");
  },
  blurScenario = function blurScenario(): void {
    render(() => <ShowcaseCatalogCard node={noteNode(note())} />);

    const card = getNoteCard();
    focusCard(card);
    fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

    expect(card).toHaveAttribute("aria-pressed", "true");

    act(() => {
      card.blur();
    });

    expect(card).toHaveAttribute("aria-pressed", "false");
  },
  registerHoverAndFocusTests = function registerHoverAndFocusTests(): void {
    test("hover reveals the flip control but keeps the front", () => {
      expect.hasAssertions();

      hoverScenario();
    });

    test("focus reveals the control without swapping", () => {
      expect.hasAssertions();

      focusScenario();
    });

    test("the whole cell reveals the control, including the ownership footer", () => {
      expect.hasAssertions();

      cellScenario();
    });
  },
  registerFlipActionTests = function registerFlipActionTests(): void {
    test("the flip control shows the back and never opens the card", async () => {
      expect.hasAssertions();

      await flipControlScenario();
    });

    test("clicking the card body while back opens the note at that face", async () => {
      expect.hasAssertions();

      await cardClickScenario();
    });
  },
  registerDismissalTests = function registerDismissalTests(): void {
    test("leaving the card returns to the front", async () => {
      expect.hasAssertions();

      await leaveScenario();
    });

    test("blurring the card returns to the front", () => {
      expect.hasAssertions();

      blurScenario();
    });
  };

describe("showcase catalog card face flip", () => {
  registerHoverAndFocusTests();
  registerFlipActionTests();
  registerDismissalTests();
});
