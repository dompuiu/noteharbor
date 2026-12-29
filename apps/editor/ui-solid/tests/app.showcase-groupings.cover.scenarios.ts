import { expect, vi } from "vitest";
import { screen, waitFor } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import runWithSetupModule from "./support/run-with-setup";
import showcaseGroupingsSupportModule from "./app.showcase-groupings.support";

const { getShowcaseTree, updateNode } = apiModule,
  {
    DERIVED_NOTE,
    MANUAL_NOTE,
    SHOWCASE_ROUTES,
    SUB_GROUPING_NODE_ID,
    TOP_NOTE_NODE_ID,
    groupingCard,
    groupingNode,
    noteNode,
    renderAt,
    setupTest,
    summerTree,
  } = showcaseGroupingsSupportModule,
  expectGroupingCoverSource = async function expectGroupingCoverSource(
    source: string,
  ): Promise<void> {
    const groupButton = await screen.findByRole("button", {
        name: "Open grouping Sub",
      }),
      image = groupButton.querySelector("img");

    expect(image).toHaveAttribute("src", source);
  },
  mockEmptyGroupingTree = function mockEmptyGroupingTree(): void {
    const emptyGrouping = groupingNode({ id: 20, name: "Sub" });

    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        {
          ...summerTree(),
          children: [noteNode(TOP_NOTE_NODE_ID), emptyGrouping],
        },
      ],
      showcase_id: 1,
    });
  },
  subWithDeepGrouping =
    function subWithDeepGrouping(): DomainTypes.ShowcaseNode {
      return groupingNode({
        children: [
          noteNode(TOP_NOTE_NODE_ID),
          groupingNode({ id: 30, name: "Deep" }),
        ],
        id: 20,
        name: "Sub",
      });
    },
  mockDeepGroupingTree = function mockDeepGroupingTree(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        {
          ...summerTree(),
          children: [subWithDeepGrouping()],
        },
      ],
      showcase_id: 1,
    });
  },
  makeNestedEmptyGroupings =
    function makeNestedEmptyGroupings(): DomainTypes.ShowcaseNode {
      return groupingNode({
        children: [
          groupingNode({
            children: [groupingNode({ id: 31, name: "Deeper" })],
            id: 30,
            name: "Deep",
          }),
        ],
        id: 20,
        name: "Sub",
      });
    },
  mockGroupingOfEmptyGroupingsTree =
    function mockGroupingOfEmptyGroupingsTree(): void {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [noteNode(TOP_NOTE_NODE_ID), makeNestedEmptyGroupings()],
          },
        ],
        showcase_id: 1,
      });
    },
  mockManualCoverUpdate = function mockManualCoverUpdate(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [summerTree({ coverNote: MANUAL_NOTE })],
      showcase_id: 1,
    });
    vi.mocked(updateNode).mockResolvedValue({
      node: groupingNode({ coverNote: undefined, id: 20, name: "Sub" }),
    });
  },
  clickMakeNoteCover = async function clickMakeNoteCover(
    user: UserEvent,
  ): Promise<void> {
    await user.click(groupingCard("Sub"));
    await user.click(
      screen.getByRole("button", { name: "Actions for 1 2020" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Make this the cover" }),
    );
  },
  clickClearGroupingCover = async function clickClearGroupingCover(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Sub" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Clear the cover" }));
  },
  groupingCardShowsFirstNoteAsCover =
    async function groupingCardShowsFirstNoteAsCover(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await expectGroupingCoverSource(
          "/api/images/notes/100/front-thumbnail.jpg?v=2024-05-01",
        );
      });
    },
  manualCoverWinsOverDerivedNote =
    async function manualCoverWinsOverDerivedNote(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue({
          nodes: [summerTree({ coverNote: MANUAL_NOTE })],
          showcase_id: 1,
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await expectGroupingCoverSource(
          "/api/images/notes/200/front-thumbnail.jpg?v=2024-06-01",
        );
      });
    },
  emptyGroupingShowsNameAndPlaceholder =
    async function emptyGroupingShowsNameAndPlaceholder(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockEmptyGroupingTree();
        renderAt(SHOWCASE_ROUTES.showcase(1));

        const card = await screen.findByRole("button", {
          name: "Open grouping Sub",
        });

        expect(card.querySelector("img")).toBeNull();
        expect(card).toHaveTextContent("Sub");
      });
    },
  emptyGroupingStaysVisibleInOneView =
    async function emptyGroupingStaysVisibleInOneView(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockEmptyGroupingTree();
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await screen.findByRole("heading", { name: "Summer" });

        expect(
          screen.getByRole("button", { name: "Open grouping Sub" }),
        ).toBeInTheDocument();
      });
    },
  emptyNestedGroupingStaysVisibleOnDrilledLevel =
    async function emptyNestedGroupingStaysVisibleOnDrilledLevel(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockDeepGroupingTree();
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

        await expect(
          screen.findByRole("button", { name: "2020 · 1" }),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Open grouping Deep" }),
        ).toBeInTheDocument();
      });
    },
  groupingOfEmptyGroupingsStaysVisible =
    async function groupingOfEmptyGroupingsStaysVisible(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockGroupingOfEmptyGroupingsTree();
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await screen.findByRole("heading", { name: "Summer" });

        expect(
          screen.getByRole("button", { name: "Open grouping Sub" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "2020 · 1" }),
        ).toBeInTheDocument();
      });
    },
  noteMenuMakesNoteCover =
    async function noteMenuMakesNoteCover(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        vi.mocked(updateNode).mockResolvedValue({
          node: groupingNode({ coverNote: DERIVED_NOTE, id: 20, name: "Sub" }),
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await screen.findByRole("button", { name: "Open grouping Sub" });
        await clickMakeNoteCover(user);

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
            cover_note_id: 100,
          });
        });
      });
    },
  groupingMenuClearsManualCover =
    async function groupingMenuClearsManualCover(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockManualCoverUpdate();
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await clickClearGroupingCover(user);

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
            cover_note_id: undefined,
          });
        });
      });
    },
  groupingCoverCases = [
    {
      scenario: groupingCardShowsFirstNoteAsCover,
      title: "a grouping card shows the first note beneath it as its cover",
    },
    {
      scenario: manualCoverWinsOverDerivedNote,
      title: "the manual cover wins over the derived note",
    },
    {
      scenario: emptyGroupingShowsNameAndPlaceholder,
      title: "an empty grouping shows its name and a placeholder",
    },
    {
      scenario: emptyGroupingStaysVisibleInOneView,
      title: "an empty grouping stays visible in the one view",
    },
    {
      scenario: emptyNestedGroupingStaysVisibleOnDrilledLevel,
      title: "an empty nested grouping stays visible on its drilled level",
    },
    {
      scenario: groupingOfEmptyGroupingsStaysVisible,
      title: "a grouping holding only empty groupings stays visible",
    },
  ],
  groupingCoverActionCases = [
    {
      scenario: noteMenuMakesNoteCover,
      title: "the note menu makes a note the grouping's cover immediately",
    },
    {
      scenario: groupingMenuClearsManualCover,
      title: "the grouping menu clears a manual cover immediately",
    },
  ],
  scenarios = { groupingCoverActionCases, groupingCoverCases };

export default scenarios;
