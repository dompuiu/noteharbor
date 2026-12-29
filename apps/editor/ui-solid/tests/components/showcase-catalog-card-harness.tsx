/* oxlint-disable unicorn-js/consistent-arrow-return-style -- Ported showcase code and tests preserve the React layout; this rule records the port baseline. */
import {
  fireEvent,
  render,
  screen,
  within,
} from "../support/solid-testing-library";
import type { ComponentProps } from "solid-js";
import type DomainTypes from "../../src/types/domain";
import ShowcaseCatalogCard from "../../src/components/showcase-catalog-card";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

const { makeCatalogEntry, makeImage, makeNote, makeShowcaseNode } =
    fixturesModule,
  NOTE_NODE_ID = 20,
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
    render(() => (
      <ShowcaseCatalogCard node={noteNode(note())} {...properties} />
    ));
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
  },
  showcaseHarness = {
    BACK,
    FRONT,
    entryNode,
    flipCard,
    hoverCardCell,
    hoverRevealCycle,
    note,
    noteNode,
    renderCardWithCellAndFooter,
    renderNoteCardButton,
    requireElement,
    revealFlipControl,
    unseenEntry,
    visibleImage,
  };

export default showcaseHarness;
