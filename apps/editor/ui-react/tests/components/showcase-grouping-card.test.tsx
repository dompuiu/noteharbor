import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import fixturesModule from "../support/fixtures";
import showcaseGroupingCardSupport from "./showcase-grouping-card.support";
import userEvent from "@testing-library/user-event";

const { makeCatalogEntry, makeShowcaseNode } = fixturesModule,
  {
    FIRST_NOTE_NODE_ID,
    SECOND_NOTE_NODE_ID,
    expectHeaderContent,
    expectHeaderPlacement,
    groupingNode,
    note,
    noteNode,
    renderCard,
    requireElement,
  } = showcaseGroupingCardSupport;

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
