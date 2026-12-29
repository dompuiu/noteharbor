import { expect, vi } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "./support/solid-testing-library";
import showcaseGroupingsDuplicateModule from "./app.showcase-groupings.duplicate.support";
import showcaseGroupingsSupportModule from "./app.showcase-groupings.support";
import userEvent from "@testing-library/user-event";

const {
    SHOWCASE_ROUTES,
    duplicateNode,
    groupingNode,
    renderAt,
    renderShowcaseAtOne,
    setupTest,
  } = showcaseGroupingsSupportModule,
  {
    expectDuplicateCompleted,
    expectDuplicateDialogTargets,
    expectDuplicateHasNowhereToLand,
    expectRefusedDuplicateKeepsDialogOpen,
    expectRetryLoadsDuplicateTree,
    mockDuplicateShowcaseTrees,
    mockEmptyTargetShowcaseTrees,
    mockRetryingShowcaseTree,
    openDuplicateDialog,
    selectProofsAndConfirmDuplicate,
  } = showcaseGroupingsDuplicateModule,
  mockDuplicateIntoProofs = function mockDuplicateIntoProofs(): void {
    mockDuplicateShowcaseTrees();
    vi.mocked(duplicateNode).mockResolvedValue({
      node: groupingNode({ id: 90, name: "Sub" }),
    });
  },
  mockRefusedDuplicate = function mockRefusedDuplicate(): void {
    mockDuplicateShowcaseTrees();
    vi.mocked(duplicateNode).mockRejectedValue(
      new Error("The destination parent is not in the target showcase."),
    );
  },
  duplicateDisabledWithoutShowcase =
    async function duplicateDisabledWithoutShowcase(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));
        await screen.findByRole("button", { name: "Open grouping Sub" });
        await user.click(
          screen.getByRole("button", { name: "Actions for Sub" }),
        );

        expect(
          screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
        ).toBeDisabled();
      });
    },
  picksTargetAndParent = async function picksTargetAndParent(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockDuplicateIntoProofs();
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectDuplicateDialogTargets(dialog);
        await selectProofsAndConfirmDuplicate(user, dialog);
        await expectDuplicateCompleted();
      }
    });
  },
  explainsNowhereToLand =
    async function explainsNowhereToLand(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockEmptyTargetShowcaseTrees();
        renderShowcaseAtOne();
        await screen.findByRole("button", { name: "Open grouping Sub" });

        {
          const dialog = await openDuplicateDialog(user);

          await expectDuplicateHasNowhereToLand(dialog);
        }
      });
    },
  failedTreeLoadCanRetry =
    async function failedTreeLoadCanRetry(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockRetryingShowcaseTree();
        renderShowcaseAtOne();
        await screen.findByRole("button", { name: "Open grouping Sub" });

        {
          const dialog = await openDuplicateDialog(user);

          await expectRetryLoadsDuplicateTree(user, dialog);
        }
      });
    },
  refusedDuplicateKeepsDialog =
    async function refusedDuplicateKeepsDialog(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockRefusedDuplicate();
        renderShowcaseAtOne();
        await screen.findByRole("button", { name: "Open grouping Sub" });

        {
          const dialog = await openDuplicateDialog(user);

          await expectRefusedDuplicateKeepsDialogOpen(user, dialog);

          expect(screen.getByRole("dialog")).toBeInTheDocument();
        }
      });
    },
  scenarioCases = [
    {
      scenario: duplicateDisabledWithoutShowcase,
      title: "the duplicate item is disabled when there is no other showcase",
    },
    {
      scenario: picksTargetAndParent,
      title: "picks a target and parent, then confirms with a toast",
    },
    {
      scenario: explainsNowhereToLand,
      title: "explains a target with nowhere to put the copy",
    },
    {
      scenario: failedTreeLoadCanRetry,
      title: "a failed tree load shows an error that can be retried",
    },
    {
      scenario: refusedDuplicateKeepsDialog,
      title: "a refused duplicate keeps the dialog open and shows the message",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
