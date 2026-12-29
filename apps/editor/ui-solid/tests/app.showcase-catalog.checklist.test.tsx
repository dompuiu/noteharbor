import { describe, expect, test, vi } from "vitest";
import apiModule from "../src/lib/api";
import catalogAssertionsModule from "./app.showcase-catalog.assertions";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogSupportModule from "./app.showcase-catalog.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "./support/solid-testing-library";
import userEvent from "@testing-library/user-event";

var { getShowcaseTree } = apiModule,
  { makeShowcaseNode } = fixturesModule,
  { SHOWCASE_ROUTES } = routesModule,
  {
    FIRST_ROOT_CHILD_NODE_ID,
    OWNED_NOTE,
    OWNED_NOTE_NODE_ID,
    SECOND_NOTE_NODE_ID,
    SECOND_OWNED_ENTRY_NOTE,
    SEEN_NOTE,
    THIRD_CHILD_NODE_ID,
    THIRD_POSITION,
    catalogTree,
    categoryNode,
    entryNode,
    noteNode,
  } = catalogFixturesModule,
  { expectSubgroupChipCounts } = catalogAssertionsModule,
  { openShowcase, renderAt, setupTest } = catalogSupportModule,
  printsOwnedShareBeside =
    async function printsOwnedShareBeside(): Promise<void> {
      await openShowcase();

      // The meter never needs a hover to say what it measures.
      expect(screen.getByText("2 of 4 owned")).toBeInTheDocument();
      expect(screen.getByText("50%")).toBeInTheDocument();
    },
  makeSubGrouping = function makeSubGrouping(): ReturnType<
    typeof makeShowcaseNode
  > {
    return makeShowcaseNode({
      children: [
        noteNode(OWNED_NOTE_NODE_ID, OWNED_NOTE),
        noteNode(SECOND_NOTE_NODE_ID, SECOND_OWNED_ENTRY_NOTE, 2),
        entryNode(
          THIRD_CHILD_NODE_ID,
          { catalog_number: "25d" },
          THIRD_POSITION,
        ),
      ],
      id: 50,
      name: "Sub",
      node_type: "grouping",
      parent_node_id: 10,
      position: 5,
    });
  },
  expectRootChipCounts = function expectRootChipCounts(): void {
    expect(screen.getByRole("button", { name: "All (4)" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Owned (2)" }),
    ).toBeInTheDocument();
  },
  chipsMeterDescribeLevel =
    async function chipsMeterDescribeLevel(): Promise<void> {
      const user = userEvent.setup(),
        group = makeSubGrouping();

      await openShowcase([
        categoryNode([noteNode(FIRST_ROOT_CHILD_NODE_ID, SEEN_NOTE), group]),
      ]);

      // At the root the counts describe the whole showcase tree.
      expectRootChipCounts();
      await user.click(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      );
      await expectSubgroupChipCounts();
    },
  makeSingleNoteSubGrouping = function makeSingleNoteSubGrouping(): ReturnType<
    typeof makeShowcaseNode
  > {
    return makeShowcaseNode({
      children: [noteNode(OWNED_NOTE_NODE_ID, OWNED_NOTE)],
      id: 50,
      name: "Sub",
      node_type: "grouping",
      parent_node_id: 10,
    });
  },
  expectAllCardsRestored = function expectAllCardsRestored(): void {
    expect(screen.getByRole("button", { name: "All (1)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByText("No seen cards.")).not.toBeInTheDocument();
  },
  emptyFilterThisLevel = async function emptyFilterThisLevel(): Promise<void> {
    const user = userEvent.setup(),
      group = makeSingleNoteSubGrouping();

    await openShowcase([categoryNode([group])]);
    await user.click(
      await screen.findByRole("button", { name: "Open grouping Sub" }),
    );

    // Seen exists in the showcase but not under Sub.
    await user.click(await screen.findByRole("button", { name: "Seen (0)" }));

    expect(screen.getByText("No seen cards.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show all cards" }));
    expectAllCardsRestored();
  },
  failedLoadNamesProblem =
    async function failedLoadNamesProblem(): Promise<void> {
      const user = userEvent.setup();
      vi.mocked(getShowcaseTree)
        .mockRejectedValueOnce(new Error("The store is offline."))
        .mockResolvedValueOnce({ nodes: catalogTree(), showcase_id: 1 });

      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByText("Could not load this showcase."),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("The store is offline.")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Try again" }));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
    },
  registerCatalogChecklistA = function registerCatalogChecklistA(): void {
    test("prints the owned share beside the meter, not just a percentage", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, printsOwnedShareBeside);
    });

    test("the chips and the meter describe the level you stand in", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, chipsMeterDescribeLevel);
    });

    test("an empty filter at this level offers a way back to every card", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, emptyFilterThisLevel);
    });
  },
  registerCatalogChecklistB = function registerCatalogChecklistB(): void {
    test("a failed load names the problem and offers Try again", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failedLoadNamesProblem);
    });
  };

// The catalog checklist tests drive the real shell (sidebar + routes) with the
// Web API mocked. The other screens are stubbed so the assertions land on the
// Showcase canvas, the ownership menu, the finder, and Slideshow.
vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-catalog.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.noteEditForm;
});

describe("the catalog checklist", () => {
  registerCatalogChecklistA();
  registerCatalogChecklistB();
});
