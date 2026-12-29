import { expect, vi } from "vitest";
import { screen, within } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

const { openSub, renderAt, setupTest } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  { getShowcaseTree } = apiModule,
  expectExpandedSummer = function expectExpandedSummer(): void {
    // One view keeps empty categories visible so they can be filled.
    expect(screen.getByRole("heading", { name: "Vienna" })).toBeInTheDocument();
    // A category always shows its contents: the child grouping and note are
    // Visible without opening anything.
    expect(
      screen.getByRole("button", { name: "Open grouping Sub" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "1917 · 1 leu" }),
    ).toBeInTheDocument();
  },
  expectNoteBeforeGrouping =
    async function expectNoteBeforeGrouping(): Promise<void> {
      const noteCard = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        }),
        groupingCard = screen.getByRole("button", {
          name: "Open grouping Sub",
        }),
        cards = within(
          screen.getByRole("region", { name: "Category Summer" }),
        ).getAllByRole("button");

      expect(cards.indexOf(noteCard)).toBeLessThan(cards.indexOf(groupingCard));
    },
  landsOnExpandedCategories =
    async function landsOnExpandedCategories(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();

        expectExpandedSummer();
      });
    },
  categoryShowsChildrenInOrder =
    async function categoryShowsChildrenInOrder(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await expectNoteBeforeGrouping();
      });
    },
  openingGroupingShowsChildren =
    async function openingGroupingShowsChildren(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSub();

        await expect(
          screen.findByRole("button", { name: "1930 · 10 lei" }),
        ).resolves.toBeInTheDocument();
      });
    },
  emptyShowcaseShowsMessage =
    async function emptyShowcaseShowsMessage(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue({
          nodes: [],
          showcase_id: 1,
        });
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByText("This showcase is empty."),
        ).resolves.toBeInTheDocument();
      });
    },
  emptyCategoryStaysVisible =
    async function emptyCategoryStaysVisible(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Vienna" }),
        ).resolves.toBeInTheDocument();

        const section = screen.getByRole("region", { name: "Category Vienna" });

        expect(
          within(section).getByRole("button", {
            name: "Add a note or placeholder",
          }),
        ).toBeInTheDocument();
      });
    },
  scenarioCases = [
    {
      scenario: landsOnExpandedCategories,
      title: "lands on expanded Categories with their contents inline",
    },
    {
      scenario: categoryShowsChildrenInOrder,
      title: "a Category shows its direct children in manual order",
    },
    {
      scenario: openingGroupingShowsChildren,
      title: "opening a Grouping shows its direct children",
    },
    {
      scenario: emptyShowcaseShowsMessage,
      title: "an empty showcase shows its message",
    },
    {
      scenario: emptyCategoryStaysVisible,
      title: "an empty category stays visible so it can be filled",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
