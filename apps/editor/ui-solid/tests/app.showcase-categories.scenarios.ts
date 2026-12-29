import { expect, vi } from "vitest";
import type ApiTypes from "../src/types/api";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import categoriesSupport from "./app.showcase-categories.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "./support/solid-testing-library";

const { getShowcaseTree } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  { makeNote, makeShowcaseNode } = fixturesModule,
  { SUMMER_NODE, renderAt, setupTest } = categoriesSupport,
  directNote: DomainTypes.ShowcaseNode = makeShowcaseNode({
    id: 40,
    note: makeNote({ denomination: "1", id: 100, issue_date: "2020" }),
    note_id: 100,
    parent_node_id: 10,
  }),
  nestedNote: DomainTypes.ShowcaseNode = {
    ...directNote,
    id: 42,
    note: makeNote({ denomination: "2", id: 101, issue_date: "2021" }),
    note_id: 101,
    parent_node_id: 41,
  },
  summerDirectTree: ApiTypes.ShowcaseTreePayload = {
    nodes: [{ ...SUMMER_NODE, children: [directNote] }],
    showcase_id: 1,
  },
  summerGroupedTree: ApiTypes.ShowcaseTreePayload = {
    nodes: [
      {
        ...SUMMER_NODE,
        children: [
          directNote,
          makeShowcaseNode({
            children: [nestedNote],
            cover_note_id: 101,
            id: 41,
            name: "Proofs",
            node_type: "grouping",
            parent_node_id: 10,
            position: 2,
          }),
        ],
      },
    ],
    showcase_id: 1,
  },
  showsExpandedSectionPerTopLevelCategory =
    async function showsExpandedSectionPerTopLevelCategory(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(screen.queryByText("0 entries")).not.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "New category" }),
        ).toBeInTheDocument();
      });
    },
  showsExpandedSectionAndAddTile =
    async function showsExpandedSectionAndAddTile(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue(summerDirectTree);
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "New category" }),
        ).toBeInTheDocument();
      });
    },
  viewModePrintsEntryAndGroupingCounts =
    async function viewModePrintsEntryAndGroupingCounts(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue(summerGroupedTree);
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByText("1 entry · 1 grouping"),
        ).resolves.toBeInTheDocument();
      });
    },
  dropsZeroCountFromSectionMeta =
    async function dropsZeroCountFromSectionMeta(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getShowcaseTree).mockResolvedValue(summerDirectTree);
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(screen.findByText("1 entry")).resolves.toBeInTheDocument();
        expect(screen.queryByText(/groupings?$/)).not.toBeInTheDocument();
      });
    },
  keepsEmptyCategoryVisible =
    async function keepsEmptyCategoryVisible(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
      });
    },
  scenarioCases = [
    {
      scenario: showsExpandedSectionPerTopLevelCategory,
      title: "shows an expanded section per top-level category",
    },
    {
      scenario: showsExpandedSectionAndAddTile,
      title: "shows the expanded section and the add tile",
    },
    {
      scenario: viewModePrintsEntryAndGroupingCounts,
      title:
        "view mode prints the direct entry and grouping counts under the title",
    },
    {
      scenario: dropsZeroCountFromSectionMeta,
      title: "drops a count that is zero from the section meta",
    },
    {
      scenario: keepsEmptyCategoryVisible,
      title: "keeps an empty category visible so it can be filled",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
