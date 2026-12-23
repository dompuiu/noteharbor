import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import { screen } from "@testing-library/react";
import showcaseGroupingCardSupport from "./showcase-grouping-card.support";

const { makeShowcaseNode } = fixturesModule,
  {
    FIRST_NOTE_NODE_ID,
    SECOND_NOTE_NODE_ID,
    THIRD_NOTE_NODE_ID,
    expectRailFooterCount,
    expectRailFooterNoHeader,
    expectRailParts,
    groupingNode,
    noteNode,
    renderCard,
    requireElement,
  } = showcaseGroupingCardSupport;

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
