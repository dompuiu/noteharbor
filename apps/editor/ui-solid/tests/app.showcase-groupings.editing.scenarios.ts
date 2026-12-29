import { expect, vi } from "vitest";
import { screen, waitFor } from "./support/solid-testing-library";
import runWithSetupModule from "./support/run-with-setup";
import showcaseGroupingsEditingModule from "./app.showcase-groupings.editing.support";
import showcaseGroupingsSupportModule from "./app.showcase-groupings.support";
import userEvent from "@testing-library/user-event";

const {
    SHOWCASE_ROUTES,
    SUB_GROUPING_NODE_ID,
    createShowcaseNode,
    deleteNode,
    groupingCard,
    groupingNode,
    renderAt,
    renderShowcaseAtOne,
    setupTest,
    updateNode,
  } = showcaseGroupingsSupportModule,
  {
    fillAndAddGrouping,
    openAddGroupingDialog,
    removeGroupingViaMenu,
    renameGroupingTo,
  } = showcaseGroupingsEditingModule,
  expectAddGroupingCall = async function expectAddGroupingCall(
    name: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(createShowcaseNode).toHaveBeenCalledWith(1, {
        name,
        parent_id: 10,
        type: "grouping",
      });
    });
  },
  expectNodeRename = async function expectNodeRename(
    name: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, { name });
    });
  },
  expectGroupingDeleted =
    async function expectGroupingDeleted(): Promise<void> {
      await waitFor(() => {
        expect(deleteNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID);
      });
    },
  expectSubChildrenHidden = function expectSubChildrenHidden(): void {
    // Sub's own child note and the deeper grouping are not on the Summer level.
    expect(
      screen.queryByRole("button", { name: "2020 · 1" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open grouping Deep" }),
    ).not.toBeInTheDocument();
  },
  expectDrilledSubDetails =
    async function expectDrilledSubDetails(): Promise<void> {
      await expect(
        screen.findByRole("button", { name: "2020 · 1" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Open grouping Deep" }),
      ).toBeInTheDocument();
    },
  creatingGroupingWritesImmediately =
    async function creatingGroupingWritesImmediately(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        vi.mocked(createShowcaseNode).mockResolvedValue({
          node: groupingNode({ id: 40, name: "New group" }),
        });
        renderShowcaseAtOne();
        await screen.findByRole("button", { name: "Open grouping Sub" });

        {
          const dialog = await openAddGroupingDialog(user);

          await fillAndAddGrouping(user, dialog, "New group");
          await expectAddGroupingCall("New group");

          expect(groupingCard("New group")).toBeInTheDocument();
        }
      });
    },
  renamingWritesImmediately =
    async function renamingWritesImmediately(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        vi.mocked(updateNode).mockResolvedValue({
          node: groupingNode({ id: 20, name: "Renamed" }),
        });
        renderShowcaseAtOne();
        await screen.findByRole("button", { name: "Open grouping Sub" });
        await renameGroupingTo(user, "Renamed");
        await expectNodeRename("Renamed");

        expect(groupingCard("Renamed")).toBeInTheDocument();
      });
    },
  removingGroupingDeletesImmediately =
    async function removingGroupingDeletesImmediately(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderShowcaseAtOne();
        await screen.findByRole("button", { name: "Open grouping Sub" });
        await removeGroupingViaMenu(user);
        await expectGroupingDeleted();

        expect(
          screen.queryByRole("button", { name: "Open grouping Sub" }),
        ).not.toBeInTheDocument();
      });
    },
  drillsOneLevelAtATime =
    async function drillsOneLevelAtATime(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await screen.findByRole("button", { name: "Open grouping Sub" });
        expectSubChildrenHidden();
        await userEvent.click(groupingCard("Sub"));
        await expectDrilledSubDetails();
      });
    },
  scenarioCases = [
    {
      scenario: creatingGroupingWritesImmediately,
      title: "creating a grouping from the add dialog writes immediately",
    },
    {
      scenario: renamingWritesImmediately,
      title: "renaming a grouping writes immediately from its menu",
    },
    {
      scenario: removingGroupingDeletesImmediately,
      title: "removing a grouping confirms and deletes immediately",
    },
    {
      scenario: drillsOneLevelAtATime,
      title:
        "drills one level at a time and never renders grandchildren inline",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
