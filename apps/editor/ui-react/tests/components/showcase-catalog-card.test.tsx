import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { ComponentProps } from "react";
import type DomainTypes from "../../src/types/domain";
import ShowcaseCatalogCard from "../../src/components/showcase-catalog-card";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

var { makeCatalogEntry, makeImage, makeNote, makeShowcaseNode } =
  fixturesModule;

const NOTE_NODE_ID = 20,
  ENTRY_NODE_ID = 21,
  FRONT = makeImage({
    localPath: "/api/images/notes/101/front.jpg",
    type: "front",
    variant: "thumbnail",
  }),
  BACK = makeImage({
    localPath: "/api/images/notes/101/back.jpg",
    type: "back",
    variant: "thumbnail",
  }),
  note = function note(
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22a",
      denomination: "1 leu",
      id: 101,
      images: [FRONT, BACK],
      issue_date: "1917",
      owned: true,
      tags: [],
      updated_at: "rev-101",
      ...overrides,
    });
  },
  noteNode = function noteNode(
    theNote: DomainTypes.Note,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id: NOTE_NODE_ID,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: 10,
      position: 1,
    });
  },
  entryNode = function entryNode(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      entry: makeCatalogEntry({
        catalog_number: "22a",
        denomination: "1 leu",
        issue_date: "1917",
      }),
      id: ENTRY_NODE_ID,
      node_type: "catalog_entry",
      parent_node_id: 10,
      position: 1,
    });
  },
  requireElement = function requireElement(
    element: LockedElement | null | undefined,
  ): Element {
    if (!element) {
      throw new Error("expected element");
    }

    return domTypeGuards.requireElement(element);
  },
  visibleImage = function visibleImage(card: LockedHTMLElement): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(card)).getByRole("img");
  },
  cardButton = function cardButton(): HTMLElement {
    return screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
  },
  renderNoteCardButton = function renderNoteCardButton(
    properties: Readonly<
      Partial<ComponentProps<typeof ShowcaseCatalogCard>>
    > = {},
  ): HTMLElement {
    render(<ShowcaseCatalogCard node={noteNode(note())} {...properties} />);
    return cardButton();
  },
  hoverCardCell = function hoverCardCell(card: LockedHTMLElement): void {
    fireEvent.mouseEnter(requireElement(card.closest(".showcase-cell")));
  },
  flipCard = async function flipCard(card: LockedHTMLElement): Promise<void> {
    await userEvent.click(
      requireElement(card.querySelector(".showcase-card-flip")),
    );
  },
  revealFlipControl = async function revealFlipControl(
    card: LockedHTMLElement,
  ): Promise<void> {
    hoverCardCell(card);
    await flipCard(card);
  },
  hoverRevealCycle = function hoverRevealCycle(card: LockedHTMLElement): void {
    const cell = requireElement(card.closest(".showcase-cell"));

    fireEvent.mouseEnter(cell);

    expect(card.querySelector(".showcase-card-flip")).not.toBeNull();
    expect(card).toHaveAttribute("aria-pressed", "false");

    fireEvent.mouseLeave(cell);
  },
  renderCardWithCellAndFooter = function renderCardWithCellAndFooter(): {
    card: HTMLElement;
    cell: Element;
    footer: HTMLElement;
  } {
    const card = renderNoteCardButton(),
      cell = requireElement(card.closest(".showcase-cell")),
      footer = screen.getByRole("button", {
        name: "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
      });

    return { card, cell, footer };
  },
  registerFaceFlipSetupTests = function registerFaceFlipSetupTests(): void {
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
  },
  registerFaceFlipNavigationTests =
    function registerFaceFlipNavigationTests(): void {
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

        render(
          <ShowcaseCatalogCard node={noteNode(note({ images: [FRONT] }))} />,
        );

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

        render(
          <ShowcaseCatalogCard node={noteNode(note({ images: [BACK] }))} />,
        );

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
    },
  unseenEntry = function unseenEntry(): DomainTypes.ShowcaseNode {
    const node = entryNode();

    return {
      ...node,
      entry: makeCatalogEntry({
        catalog_number: "22a",
        denomination: "1 leu",
        issue_date: "1917",
        notes: "Hunt the overprint.",
      }),
    };
  };

describe("showcase catalog card face flip", () => {
  registerFaceFlipSetupTests();
  registerFaceFlipNavigationTests();
});

describe("showcase catalog card placeholder notes", () => {
  test("the library label reads the placeholder's notes in the shared block", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard node={unseenEntry()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      block = requireElement(card.querySelector(".showcase-card-notes"));

    expect(block).toHaveTextContent("Hunt the overprint.");
    expect(block).toHaveAttribute("title", "Hunt the overprint.");
    expect(block.className).toContain("showcase-card-notes--labels");
    expect(block.querySelector(".showcase-card-notes-label")).toHaveTextContent(
      "Note",
    );
  });

  test("the library notes block sits under the metadata row", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard node={unseenEntry()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      block = requireElement(card.querySelector(".showcase-card-notes"));

    // The block is the note card's block: a sibling under the metadata row,
    // Never inside it.
    expect(block.parentElement).toBe(card);
    expect(block.previousElementSibling?.className).toBe(
      "showcase-catalog-meta",
    );
    expect(card).toHaveAccessibleDescription(/Hunt the overprint/);
  });

  test("the auction rail reads the placeholder's notes under the date", () => {
    expect.hasAssertions();

    render(<ShowcaseCatalogCard layout="rail" node={unseenEntry()} />);

    const card = screen.getByRole("button", {
        name: /is unseen\. Replace with note/,
      }),
      rail = requireElement(card.querySelector(".showcase-catalog-rail")),
      block = requireElement(rail.querySelector(".showcase-card-notes"));

    expect(block).toHaveTextContent("Hunt the overprint.");
    expect(block.className).toContain("showcase-card-notes--rail");
    expect(block.previousElementSibling?.className).toBe(
      "showcase-catalog-date",
    );
    // The note takes the bottom slot; the empty line is for a bare position.
    expect(rail).not.toHaveTextContent("No specimen recorded yet.");
  });
});
