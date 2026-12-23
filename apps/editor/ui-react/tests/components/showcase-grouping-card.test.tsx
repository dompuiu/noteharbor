import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import ShowcaseGroupingCard from "../../src/components/showcase-grouping-card";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

const { makeCatalogEntry, makeImage, makeNote, makeShowcaseNode } =
    fixturesModule,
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
  }: {
    readonly card: LockedHTMLElement;
    readonly container: LockedHTMLElement;
    readonly grip: LockedHTMLElement;
    readonly menu: LockedHTMLElement;
  }): void {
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
  expectRailParts = function expectRailParts(rail: LockedElement): void {
    expect(rail).not.toBeNull();
    expect(rail).toHaveTextContent("Grouping");

    // The folder leads the kicker, as it leads the folio header.
    {
      const kickerIcon = rail.querySelector(
        ":scope .showcase-grouping-kicker svg",
      );

      expect(kickerIcon).not.toBeNull();
      expect(kickerIcon).toHaveClass("showcase-grouping-kicker-icon");
    }
    {
      const nameText = requireElement(
        rail.querySelector(".showcase-grouping-name-text"),
      );

      expect(nameText).not.toBeNull();
      expect(nameText.querySelector("svg")).toBeNull();
    }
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
  renderCard = function renderCard(
    node: DomainTypes.ShowcaseNode,
    options: RenderCardOptions = {},
  ): ReturnType<typeof render> {
    const grip = <span data-testid="grouping-grip" />,
      menu = (
        <button data-testid="grouping-menu" type="button">
          Actions
        </button>
      );

    return render(
      <ShowcaseGroupingCard
        grip={grip}
        layout={options.layout}
        menu={menu}
        node={node}
        onOpen={options.onOpen ?? ((): void => {})}
      />,
    );
  };

interface RenderCardOptions {
  readonly layout?: string;
  readonly onOpen?: () => void;
}

describe("showcase grouping card folio", () => {
  test("one header carries the grip, name and actions menu", () => {
    expect.hasAssertions();

    const { container } = renderCard(groupingNode([noteNode()])),
      card = screen.getByRole("button", {
        name: "Open grouping 1 leu - Tip 1 (1915-1938)",
      }),
      header = requireElement(
        container.querySelector(".showcase-grouping-head"),
      ),
      grip = screen.getByTestId("grouping-grip"),
      menu = screen.getByTestId("grouping-menu");

    expectHeaderContent(header);
    expectHeaderPlacement({ card, container, grip, menu });

    // The card is tabbed before the actions menu, matching catalog cards.
    {
      const buttons = container.querySelectorAll("button");

      expect(buttons[0]).toBe(card);
      expect(buttons[1]).toBe(menu);
    }
  });

  test("the footer summarizes direct children and no count sits in the header", () => {
    expect.hasAssertions();

    const node = groupingNode([
        noteNode(FIRST_NOTE_NODE_ID),
        noteNode(SECOND_NOTE_NODE_ID),
        makeShowcaseNode({
          id: 30,
          name: "Deep",
          node_type: "grouping",
        }),
        makeShowcaseNode({
          entry: makeCatalogEntry({
            catalog_number: "22",
            denomination: "1 leu",
          }),
          id: 40,
          node_type: "catalog_entry",
        }),
      ]),
      { container } = renderCard(node),
      summary = container.querySelector(".showcase-grouping-summary");

    expect(summary).toHaveTextContent("2 notes · 1 placeholder · 1 grouping");
    expect(
      container.querySelector(".showcase-grouping-head"),
    ).not.toHaveTextContent(/items?/);
    expect(
      screen.getByRole("button", {
        name: "Open grouping 1 leu - Tip 1 (1915-1938)",
      }),
    ).toHaveAccessibleDescription("2 notes · 1 placeholder · 1 grouping");
  });

  test("an empty grouping says so in the footer and shows a neutral cover", () => {
    expect.hasAssertions();

    const { container } = renderCard(groupingNode([]));

    expect(screen.getByText("No items yet")).toBeInTheDocument();
    expect(screen.getByText("No cover")).toBeInTheDocument();
    expect(container.querySelector(".showcase-grouping-empty")).not.toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });

  test("the resolved cover is the image and the button opens the grouping", async () => {
    expect.hasAssertions();

    const onOpen = vi.fn<() => void>(),
      cover = note(),
      { container } = renderCard(
        groupingNode([noteNode(FIRST_NOTE_NODE_ID, cover)], {
          cover_note: cover,
        }),
        { onOpen },
      ),
      card = screen.getByRole("button", {
        name: "Open grouping 1 leu - Tip 1 (1915-1938)",
      });

    expect(within(card).getByText("1 leu - Tip 1 (1915-1938)")).toBeVisible();
    expect(card.querySelector("img")).toHaveAttribute(
      "src",
      "/api/images/notes/100/front-thumbnail.jpg?v=rev-100",
    );

    await userEvent.click(card);

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".showcase-card--grouping")).toBe(card);
  });
});

describe("showcase grouping card rail label", () => {
  test("the Auction rail turns the grouping into a cover/identity split", () => {
    expect.hasAssertions();

    const { container } = renderCard(
        groupingNode([
          noteNode(FIRST_NOTE_NODE_ID),
          noteNode(SECOND_NOTE_NODE_ID),
          noteNode(THIRD_NOTE_NODE_ID),
        ]),
        { layout: "rail" },
      ),
      card = screen.getByRole("button", {
        name: "Open grouping 1 leu - Tip 1 (1915-1938)",
      }),
      rail = requireElement(
        container.querySelector(".showcase-grouping-rail-body"),
      );

    expect(card).toHaveClass("showcase-card--grouping-rail");

    expectRailParts(rail);
    expectRailFooterCount(rail);
    expectRailFooterNoHeader({ card, container });
  });

  test("the rail label still carries the grip and menu outside the button", () => {
    expect.hasAssertions();

    const { container } = renderCard(
        groupingNode([noteNode(FIRST_NOTE_NODE_ID)]),
        {
          layout: "rail",
        },
      ),
      card = screen.getByRole("button", {
        name: "Open grouping 1 leu - Tip 1 (1915-1938)",
      });

    expect(card).not.toContainElement(screen.getByTestId("grouping-grip"));
    expect(card).not.toContainElement(screen.getByTestId("grouping-menu"));
    expect(container.querySelector(".showcase-reorder-bar")).toBeNull();
  });

  test("the rail count counts records, not nested containers", () => {
    expect.hasAssertions();

    const { container } = renderCard(
        groupingNode([
          noteNode(FIRST_NOTE_NODE_ID),
          noteNode(SECOND_NOTE_NODE_ID),
          makeShowcaseNode({
            id: 30,
            name: "Deep",
            node_type: "grouping",
          }),
        ]),
        { layout: "rail" },
      ),
      count = container.querySelector(".showcase-grouping-rail-count");

    expect(count).toHaveTextContent("2");
    expect(
      container.querySelector(".showcase-grouping-summary"),
    ).toHaveTextContent("2 notes · 1 grouping");
  });

  test("an empty rail label skips the zero count", () => {
    expect.hasAssertions();

    const { container } = renderCard(groupingNode([]), { layout: "rail" });

    expect(
      container.querySelector(".showcase-grouping-summary"),
    ).toHaveTextContent("No items yet");
    expect(container.querySelector(".showcase-grouping-rail-stats")).toBeNull();
  });
});
