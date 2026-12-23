import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import ShowcaseCatalogCard from "../../src/components/showcase-catalog-card";
import showcaseHarnessModule from "./showcase-catalog-card-harness";
import userEvent from "@testing-library/user-event";

const {
  BACK,
  FRONT,
  entryNode,
  note,
  noteNode,
  renderNoteCardButton,
  requireElement,
  visibleImage,
} = showcaseHarnessModule;

describe("showcase catalog card face flip navigation", () => {
  test("shift or ctrl plus an arrow flips; a plain arrow does not", () => {
    expect.hasAssertions();

    const card = renderNoteCardButton();

    act(() => {
      card.focus();
    });

    fireEvent.keyDown(card, { key: "ArrowRight" });

    expect(card).toHaveAttribute("aria-pressed", "false");

    fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(card).toHaveFocus();

    fireEvent.keyDown(card, { ctrlKey: true, key: "ArrowLeft" });

    expect(card).toHaveAttribute("aria-pressed", "false");
  });

  test("a front-only note has no flip control and never swaps", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard node={noteNode(note({ images: [FRONT] }))} />);

    const card = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
    fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
    act(() => {
      card.focus();
    });

    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).not.toHaveAttribute("aria-pressed");

    fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

    expect(card).not.toHaveAttribute("aria-pressed");
  });

  test("a back-only note shows the back and has no flip control", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard node={noteNode(note({ images: [BACK] }))} />);

    const card = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
    fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
    act(() => {
      card.focus();
    });

    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).not.toHaveAttribute("aria-pressed");
    expect(visibleImage(card)).toHaveAttribute(
      "src",
      "/api/images/notes/101/back.jpg?v=rev-101",
    );
  });

  test("the auction rail layout flips the same way", async () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard layout="rail" node={noteNode(note())} />);

    const card = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
    fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
    await userEvent.click(
      requireElement(card.querySelector(".showcase-card-flip")),
    );

    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(visibleImage(card)).toHaveAttribute(
      "src",
      "/api/images/notes/101/back.jpg?v=rev-101",
    );
  });

  test("an entry card draws the well, not a note's notes", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard node={entryNode()} />);

    const card = screen.getByRole("button", {
      name: /is unseen\. Replace with note/,
    });

    expect(card.querySelector(".showcase-card-notes")).toBeNull();
    expect(card.querySelector(".showcase-catalog-wellshot")).not.toBeNull();
    expect(card).not.toHaveAccessibleDescription(/Note/);
  });

  test("the auction rail says a shell holds no specimen", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard layout="rail" node={entryNode()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      rail = requireElement(card.querySelector(".showcase-catalog-rail"));

    expect(rail).toHaveTextContent("No specimen recorded yet.");
    expect(rail.querySelector(".showcase-card-notes")).toBeNull();
  });
});
