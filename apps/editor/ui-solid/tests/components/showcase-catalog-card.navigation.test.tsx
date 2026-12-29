/* oxlint-disable eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- The showcase-catalog-card navigation test suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "../support/solid-act";
import { fireEvent, render, screen } from "../support/solid-testing-library";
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
  } = showcaseHarnessModule,
  focusCard = function focusCard(card: LockedHTMLElement): void {
    act(() => {
      card.focus();
    });
  },
  modifierArrowScenario = function modifierArrowScenario(): void {
    const card = renderNoteCardButton();

    focusCard(card);

    fireEvent.keyDown(card, { key: "ArrowRight" });

    expect(card).toHaveAttribute("aria-pressed", "false");

    fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(card).toHaveFocus();

    fireEvent.keyDown(card, { ctrlKey: true, key: "ArrowLeft" });

    expect(card).toHaveAttribute("aria-pressed", "false");
  },
  frontOnlyScenario = function frontOnlyScenario(): void {
    render(() => (
      <ShowcaseCatalogCard node={noteNode(note({ images: [FRONT] }))} />
    ));

    const card = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
    fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
    focusCard(card);

    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).not.toHaveAttribute("aria-pressed");

    fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

    expect(card).not.toHaveAttribute("aria-pressed");
  },
  backOnlyScenario = function backOnlyScenario(): void {
    render(() => (
      <ShowcaseCatalogCard node={noteNode(note({ images: [BACK] }))} />
    ));

    const card = screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
    fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
    focusCard(card);

    expect(card.querySelector(".showcase-card-flip")).toBeNull();
    expect(card).not.toHaveAttribute("aria-pressed");
    expect(visibleImage(card)).toHaveAttribute(
      "src",
      "/api/images/notes/101/back.jpg?v=rev-101",
    );
  },
  railFlipScenario = async function railFlipScenario(): Promise<void> {
    render(() => <ShowcaseCatalogCard layout="rail" node={noteNode(note())} />);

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
  },
  entryCardScenario = function entryCardScenario(): void {
    render(() => <ShowcaseCatalogCard node={entryNode()} />);

    const card = screen.getByRole("button", {
      name: /is unseen\. Replace with note/,
    });

    expect(card.querySelector(".showcase-card-notes")).toBeNull();
    expect(card.querySelector(".showcase-catalog-wellshot")).not.toBeNull();
    expect(card).not.toHaveAccessibleDescription(/Note/);
  },
  railEntryScenario = function railEntryScenario(): void {
    render(() => <ShowcaseCatalogCard layout="rail" node={entryNode()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      rail = requireElement(card.querySelector(".showcase-catalog-rail"));

    expect(rail).toHaveTextContent("No specimen recorded yet.");
    expect(rail.querySelector(".showcase-card-notes")).toBeNull();
  },
  registerFlipNavigationTests = function registerFlipNavigationTests(): void {
    test("shift or ctrl plus an arrow flips; a plain arrow does not", () => {
      expect.hasAssertions();

      modifierArrowScenario();
    });

    test("a front-only note has no flip control and never swaps", () => {
      expect.hasAssertions();

      frontOnlyScenario();
    });

    test("a back-only note shows the back and has no flip control", () => {
      expect.hasAssertions();

      backOnlyScenario();
    });
  },
  registerCardNavigationTests = function registerCardNavigationTests(): void {
    test("the auction rail layout flips the same way", async () => {
      expect.hasAssertions();

      await railFlipScenario();
    });

    test("an entry card draws the well, not a note's notes", () => {
      expect.hasAssertions();

      entryCardScenario();
    });

    test("the auction rail says a shell holds no specimen", () => {
      expect.hasAssertions();

      railEntryScenario();
    });
  };

describe("showcase catalog card face flip navigation", () => {
  registerFlipNavigationTests();
  registerCardNavigationTests();
});
