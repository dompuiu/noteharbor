import { act, fireEvent, render, screen } from "@testing-library/react";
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
} = showcaseHarnessModule;

describe("showcase catalog card face flip", () => {
  test("hover reveals the flip control but keeps the front", () => {
    expect.hasAssertions();

    const card = renderNoteCardButton();

    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(visibleImage(card)).toHaveAttribute(
      "src",
      "/api/images/notes/101/front.jpg?v=rev-101",
    );

    hoverRevealCycle(card);

    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).toHaveAttribute("aria-pressed", "false");
  });

  test("focus reveals the control without swapping", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard node={noteNode(note())} />);

    const card = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
    act(() => {
      card.focus();
    });

    expect(card.querySelector(".showcase-card-flip")).not.toBeNull();
    expect(card).toHaveAttribute("aria-pressed", "false");
  });

  test("the whole cell reveals the control, including the ownership footer", () => {
    expect.hasAssertions();

    const { card, cell, footer } = renderCardWithCellAndFooter();

    fireEvent.mouseEnter(cell);

    expect(card.querySelector(".showcase-card-flip")).not.toBeNull();

    fireEvent.mouseLeave(cell);

    expect(card.querySelector(".showcase-card-flip")).toBeNull();

    act(() => {
      footer.focus();
    });

    expect(card.querySelector(".showcase-card-flip")).not.toBeNull();

    act(() => {
      footer.blur();
    });

    expect(card.querySelector(".showcase-card-flip")).toBeNull();
  });

  test("the flip control shows the back and never opens the card", async () => {
    expect.hasAssertions();

    const onOpenNote = vi.fn<() => void>(),
      card = renderNoteCardButton({ onOpenNote });

    await revealFlipControl(card);

    expect(onOpenNote).not.toHaveBeenCalled();
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(visibleImage(card)).toHaveAttribute(
      "src",
      "/api/images/notes/101/back.jpg?v=rev-101",
    );

    await flipCard(card);

    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(visibleImage(card)).toHaveAttribute(
      "src",
      "/api/images/notes/101/front.jpg?v=rev-101",
    );
  });

  test("clicking the card body while back opens the note at that face", async () => {
    expect.hasAssertions();

    const onOpenNote = vi.fn<() => void>();
    render(
      <ShowcaseCatalogCard node={noteNode(note())} onOpenNote={onOpenNote} />,
    );

    {
      const card = screen.getByRole("button", {
        name: "Pick 22a · 1917 · 1 leu",
      });
      fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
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
  });

  test("leaving the card returns to the front", async () => {
    expect.hasAssertions();

    const card = renderNoteCardButton();

    hoverCardCell(card);
    await flipCard(card);

    expect(card).toHaveAttribute("aria-pressed", "true");

    fireEvent.mouseLeave(requireElement(card.closest(".showcase-cell")));

    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).not.toHaveFocus();
    expect(visibleImage(card)).toHaveAttribute(
      "src",
      "/api/images/notes/101/front.jpg?v=rev-101",
    );
  });

  test("blurring the card returns to the front", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard node={noteNode(note())} />);

    const card = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
    act(() => {
      card.focus();
    });
    fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

    expect(card).toHaveAttribute("aria-pressed", "true");

    act(() => {
      card.blur();
    });

    expect(card).toHaveAttribute("aria-pressed", "false");
  });
});
