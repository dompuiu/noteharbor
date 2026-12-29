/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-grouping-card support suite mirrors the React scenarios and shares their fixtures and assertions. */
import type DomainTypes from "../../src/types/domain";
import ShowcaseGroupingCard from "../../src/components/showcase-grouping-card";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import fixturesModule from "../support/fixtures";
import { render } from "../support/solid-testing-library";

const { makeImage, makeNote, makeShowcaseNode } = fixturesModule,
  DEFAULT_NOTE_ID = 100,
  FIRST_NOTE_NODE_ID = 11,
  SECOND_NOTE_NODE_ID = 12,
  THIRD_NOTE_NODE_ID = 13,
  FRONT = makeImage({
    localPath: "/api/images/notes/100/front-thumbnail.jpg",
    type: "front",
    variant: "thumbnail",
  }),
  note = function note(): DomainTypes.Note {
    return makeNote({
      denomination: "1",
      id: DEFAULT_NOTE_ID,
      images: [FRONT],
      issue_date: "1915",
      updated_at: `rev-${DEFAULT_NOTE_ID}`,
    });
  },
  noteNode = function noteNode(
    id = FIRST_NOTE_NODE_ID,
    theNote = note(),
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
    });
  },
  groupingNode = function groupingNode(
    children: readonly DomainTypes.ShowcaseNode[],
    overrides: Readonly<Partial<DomainTypes.ShowcaseNode>> = {},
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id: 20,
      name: "1 leu - Tip 1 (1915-1938)",
      node_type: "grouping",
      ...overrides,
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
  expectHeaderContent = function expectHeaderContent(
    header: LockedElement,
  ): void {
    expect(header).not.toBeNull();
    expect(header).toHaveTextContent("1 leu - Tip 1 (1915-1938)");
    // The folder leads the title, on the same x as a catalog code.
    expect(header.querySelector("svg")).not.toBeNull();
    expect(header.querySelector("svg")).toHaveClass(
      "showcase-grouping-head-icon",
    );
  },
  expectHeaderPlacement = function expectHeaderPlacement({
    card,
    container,
    grip,
    menu,
  }: HeaderPlacementArguments): void {
    expect(container.querySelector(".showcase-grouping")).toContainElement(
      domTypeGuards.requireHTMLElement(grip),
    );
    expect(card).not.toContainElement(domTypeGuards.requireHTMLElement(grip));
    expect(card).not.toContainElement(domTypeGuards.requireHTMLElement(menu));
    expect(container.querySelector(".showcase-reorder-bar")).toBeNull();
    expect(
      container.querySelector(".showcase-grouping-action"),
    ).toHaveTextContent("Open");
  },
  expectRailKicker = function expectRailKicker(rail: LockedElement): void {
    const kickerIcon = rail.querySelector(
      ":scope .showcase-grouping-kicker svg",
    );

    expect(kickerIcon).not.toBeNull();
    expect(kickerIcon).toHaveClass("showcase-grouping-kicker-icon");
  },
  expectRailName = function expectRailName(rail: LockedElement): void {
    const nameText = requireElement(
      rail.querySelector(".showcase-grouping-name-text"),
    );

    expect(nameText).not.toBeNull();
    expect(nameText.querySelector("svg")).toBeNull();
  },
  expectRailParts = function expectRailParts(rail: LockedElement): void {
    expect(rail).not.toBeNull();
    expect(rail).toHaveTextContent("Grouping");

    // The folder leads the kicker, as it leads the folio header.
    expectRailKicker(rail);
    expectRailName(rail);
  },
  expectRailFooterCount = function expectRailFooterCount(
    rail: LockedElement,
  ): void {
    expect(rail).toHaveTextContent("3 notes");
    expect(
      rail.querySelector(".showcase-grouping-rail-count"),
    ).toHaveTextContent("3");
    expect(rail).toHaveTextContent("items");
  },
  expectRailFooterNoHeader = function expectRailFooterNoHeader({
    card,
    container,
  }: {
    readonly card: LockedHTMLElement;
    readonly container: LockedHTMLElement;
  }): void {
    expect(container.querySelector(".showcase-grouping-head")).toBeNull();
    expect(container.querySelector(".showcase-grouping-meta")).toBeNull();
    expect(
      container.querySelector(".showcase-grouping-action"),
    ).toHaveTextContent("Open");
    expect(card).toHaveAccessibleDescription("3 notes");
  },
  groupingGrip = <span data-testid="grouping-grip" />,
  groupingMenu = (
    <button data-testid="grouping-menu" type="button">
      Actions
    </button>
  ),
  renderCard = function renderCard(
    node: DomainTypes.ShowcaseNode,
    options: RenderCardOptions = {},
  ): ReturnType<typeof render> {
    return render(() => (
      <ShowcaseGroupingCard
        grip={groupingGrip}
        layout={options.layout}
        menu={groupingMenu}
        node={node}
        onOpen={options.onOpen ?? ((): void => undefined)}
      />
    ));
  },
  showcaseGroupingCardSupport = {
    FIRST_NOTE_NODE_ID,
    SECOND_NOTE_NODE_ID,
    THIRD_NOTE_NODE_ID,
    expectHeaderContent,
    expectHeaderPlacement,
    expectRailFooterCount,
    expectRailFooterNoHeader,
    expectRailParts,
    groupingNode,
    note,
    noteNode,
    renderCard,
    requireElement,
  };

interface HeaderPlacementArguments {
  readonly card: LockedHTMLElement;
  readonly container: LockedHTMLElement;
  readonly grip: LockedHTMLElement;
  readonly menu: LockedHTMLElement;
}

interface RenderCardOptions {
  readonly layout?: string;
  readonly onOpen?: () => void;
}

export default showcaseGroupingCardSupport;
