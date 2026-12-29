import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import { screen } from "../support/solid-testing-library";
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
  } = showcaseGroupingCardSupport,
  getGroupingButton = function getGroupingButton(): HTMLElement {
    return screen.getByRole("button", {
      name: "Open grouping 1 leu - Tip 1 (1915-1938)",
    });
  },
  renderRail = function renderRail(
    children: readonly ReturnType<typeof noteNode>[],
  ): ReturnType<typeof renderCard> {
    return renderCard(groupingNode(children), { layout: "rail" });
  },
  railSplitScenario = function railSplitScenario(): void {
    const { container } = renderRail([
        noteNode(FIRST_NOTE_NODE_ID),
        noteNode(SECOND_NOTE_NODE_ID),
        noteNode(THIRD_NOTE_NODE_ID),
      ]),
      card = getGroupingButton(),
      rail = requireElement(
        container.querySelector(".showcase-grouping-rail-body"),
      );

    expect(card).toHaveClass("showcase-card--grouping-rail");

    expectRailParts(rail);
    expectRailFooterCount(rail);
    expectRailFooterNoHeader({ card, container });
  },
  railGripScenario = function railGripScenario(): void {
    const { container } = renderRail([noteNode(FIRST_NOTE_NODE_ID)]),
      card = getGroupingButton();

    expect(card).not.toContainElement(screen.getByTestId("grouping-grip"));
    expect(card).not.toContainElement(screen.getByTestId("grouping-menu"));
    expect(container.querySelector(".showcase-reorder-bar")).toBeNull();
  },
  railCountScenario = function railCountScenario(): void {
    const { container } = renderRail([
        noteNode(FIRST_NOTE_NODE_ID),
        noteNode(SECOND_NOTE_NODE_ID),
        makeShowcaseNode({
          id: 30,
          name: "Deep",
          node_type: "grouping",
        }),
      ]),
      count = container.querySelector(".showcase-grouping-rail-count");

    expect(count).toHaveTextContent("2");
    expect(
      container.querySelector(".showcase-grouping-summary"),
    ).toHaveTextContent("2 notes · 1 grouping");
  },
  emptyRailScenario = function emptyRailScenario(): void {
    const { container } = renderCard(groupingNode([]), { layout: "rail" });

    expect(
      container.querySelector(".showcase-grouping-summary"),
    ).toHaveTextContent("No items yet");
    expect(container.querySelector(".showcase-grouping-rail-stats")).toBeNull();
  },
  registerRailDisplayTests = function registerRailDisplayTests(): void {
    test("the Auction rail turns the grouping into a cover/identity split", () => {
      expect.hasAssertions();

      railSplitScenario();
    });

    test("the rail label still carries the grip and menu outside the button", () => {
      expect.hasAssertions();

      railGripScenario();
    });
  },
  registerRailCountTests = function registerRailCountTests(): void {
    test("the rail count counts records, not nested containers", () => {
      expect.hasAssertions();

      railCountScenario();
    });

    test("an empty rail label skips the zero count", () => {
      expect.hasAssertions();

      emptyRailScenario();
    });
  };

describe("showcase grouping card rail label", () => {
  registerRailDisplayTests();
  registerRailCountTests();
});
