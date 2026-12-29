import { describe, expect, test, vi } from "vitest";
import { screen, within } from "../support/solid-testing-library";
import fixturesModule from "../support/fixtures";
import showcaseGroupingCardSupport from "./showcase-grouping-card.support";
import userEvent from "@testing-library/user-event";

const { makeCatalogEntry, makeImage, makeNote, makeShowcaseNode } =
    fixturesModule,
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
  } = showcaseGroupingCardSupport,
  getGroupingButton = function getGroupingButton(): HTMLElement {
    return screen.getByRole("button", {
      name: "Open grouping 1 leu - Tip 1 (1915-1938)",
    });
  },
  expectFolioHeader = function expectFolioHeader(
    container: LockedHTMLElement,
    card: LockedHTMLElement,
  ): void {
    const header = requireElement(
      container.querySelector(".showcase-grouping-head"),
    );

    expectHeaderContent(header);
    expectHeaderPlacement({
      card,
      container,
      grip: screen.getByTestId("grouping-grip"),
      menu: screen.getByTestId("grouping-menu"),
    });
  },
  catalogEntryNode = function catalogEntryNode(): ReturnType<
    typeof makeShowcaseNode
  > {
    return makeShowcaseNode({
      entry: makeCatalogEntry({
        catalog_number: "22",
        denomination: "1 leu",
      }),
      id: 40,
      node_type: "catalog_entry",
    });
  },
  multiChildGroupingNode = function multiChildGroupingNode(): ReturnType<
    typeof groupingNode
  > {
    return groupingNode([
      noteNode(FIRST_NOTE_NODE_ID),
      noteNode(SECOND_NOTE_NODE_ID),
      makeShowcaseNode({
        id: 30,
        name: "Deep",
        node_type: "grouping",
      }),
      catalogEntryNode(),
    ]);
  },
  renderResolvedCoverGrouping = function renderResolvedCoverGrouping(
    onOpen: () => void,
  ): ReturnType<typeof renderCard> {
    const cover = note();
    return renderCard(
      groupingNode([noteNode(FIRST_NOTE_NODE_ID, cover)], {
        cover_note: cover,
      }),
      { onOpen },
    );
  },
  checkGroupingCoverImage = function checkGroupingCoverImage(
    card: LockedHTMLElement,
  ): void {
    const image = card.querySelector("img");

    expect(image).toHaveAttribute(
      "src",
      "/api/images/notes/100/front-thumbnail.jpg?v=rev-100",
    );
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
  },
  folioHeaderScenario = function folioHeaderScenario(): void {
    const { container } = renderCard(groupingNode([noteNode()])),
      card = getGroupingButton();

    expectFolioHeader(container, card);

    // The card is tabbed before the actions menu, matching catalog cards.
    {
      const buttons = container.querySelectorAll("button");

      expect(buttons[0]).toBe(card);
      expect(buttons[1]).toBe(screen.getByTestId("grouping-menu"));
    }
  },
  footerSummaryScenario = function footerSummaryScenario(): void {
    const { container } = renderCard(multiChildGroupingNode()),
      summary = container.querySelector(".showcase-grouping-summary");

    expect(summary).toHaveTextContent("2 notes · 1 placeholder · 1 grouping");
    expect(
      container.querySelector(".showcase-grouping-head"),
    ).not.toHaveTextContent(/items?/);
    expect(getGroupingButton()).toHaveAccessibleDescription(
      "2 notes · 1 placeholder · 1 grouping",
    );
  },
  emptyGroupingScenario = function emptyGroupingScenario(): void {
    const { container } = renderCard(groupingNode([]));

    expect(screen.getByText("No items yet")).toBeInTheDocument();
    expect(screen.getByText("No cover")).toBeInTheDocument();
    expect(container.querySelector(".showcase-grouping-empty")).not.toBeNull();
    expect(container.querySelector("img")).toBeNull();
  },
  fullScanOnlyNote = makeNote({
    id: 101,
    images: [
      makeImage({
        localPath: "/api/images/notes/101/front.jpg",
        type: "front",
        variant: "full",
      }),
    ],
    updated_at: "rev-101",
  }),
  fullScanCoverScenario = function fullScanCoverScenario(): void {
    const { container } = renderCard(
      groupingNode([noteNode(FIRST_NOTE_NODE_ID, fullScanOnlyNote)]),
    );

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("No cover")).toBeVisible();
  },
  coverOpenScenario = async function coverOpenScenario(): Promise<void> {
    const onOpen = vi.fn<() => void>(),
      { container } = renderResolvedCoverGrouping(onOpen),
      card = getGroupingButton();

    expect(within(card).getByText("1 leu - Tip 1 (1915-1938)")).toBeVisible();

    checkGroupingCoverImage(card);

    await userEvent.click(card);

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".showcase-card--grouping")).toBe(card);
  },
  registerFolioTests = function registerFolioTests(): void {
    test("one header carries the grip, name and actions menu", () => {
      expect.hasAssertions();

      folioHeaderScenario();
    });

    test("the footer summarizes direct children and no count sits in the header", () => {
      expect.hasAssertions();

      footerSummaryScenario();
    });
  },
  registerCoverTests = function registerCoverTests(): void {
    test("an empty grouping says so in the footer and shows a neutral cover", () => {
      expect.hasAssertions();

      emptyGroupingScenario();
    });

    test("the resolved cover is the image and the button opens the grouping", async () => {
      expect.hasAssertions();

      await coverOpenScenario();
    });

    test("a grouping cover never falls back to a full scan", () => {
      expect.hasAssertions();

      fullScanCoverScenario();
    });
  };

describe("showcase grouping card folio", () => {
  registerFolioTests();
  registerCoverTests();
});
