import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import showcaseActionsExercisesModule from "./use-showcase-actions.exercises";
import showcaseActionsSupportModule from "./use-showcase-actions.support";

vi.mock("../../src/lib/api", async () => {
  const { default: apiMock } = await import("./use-showcase-actions.api");
  return { default: apiMock };
});

const { api, buildNodes, makeShowcaseNode, setup, setupTest } =
    showcaseActionsSupportModule,
  {
    assertCoverAndClearFailures,
    assertFailedShellEdit,
    runCoverWithoutDisplayNode,
    runEmptyRemoveAndDecline,
    runSuccessfulDrilledRemove,
  } = showcaseActionsExercisesModule,
  submitNameDialog = async function submitNameDialog(
    result: {
      readonly current: {
        readonly actions: {
          readonly submitNameDialog: (value: string) => Promise<void>;
        };
      };
    },
    value: string,
  ): Promise<void> {
    await act(async () => {
      await result.current.actions.submitNameDialog(value);
    });
  },
  exerciseNameDialogs = async function exerciseNameDialogs(): Promise<void> {
    const { result, dialogs } = setup();

    await submitNameDialog(result, "New");
    Reflect.set(dialogs, "nameDialog", {
      kind: "rename",
      node: makeShowcaseNode({ id: 999, name: "Gone", node_type: "grouping" }),
    });
    await submitNameDialog(result, "New");
    Reflect.set(dialogs, "nameDialog", {
      kind: "rename",
      node: buildNodes()[1],
    });
    await submitNameDialog(result, "Group");

    expect(api.updateNode).not.toHaveBeenCalled();
  },
  exerciseRemoveDialogs =
    async function exerciseRemoveDialogs(): Promise<void> {
      const { result, dialogs, tree } = setup(),
        [node] = buildNodes()[1].children;

      await runEmptyRemoveAndDecline(result, node);
      await runSuccessfulDrilledRemove(result, dialogs, node);

      api.deleteNode.mockRejectedValueOnce(new Error("remove failed"));
      await act(async () => {
        await result.current.actions.handleRemove(node);
      });

      expect(tree.reportActionError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not remove the item.",
      );
    },
  registerNameDialogTest = function registerNameDialogTest(): void {
    test("submits name dialogs only for real changes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseNameDialogs);
    });
  },
  registerDuplicateDialogTest = function registerDuplicateDialogTest(): void {
    test("duplicates only existing source nodes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        await expect(
          result.current.actions.handleDuplicateNode(2),
        ).rejects.toThrow("This item is no longer on the canvas.");
      });
    });
  },
  registerRemoveDialogTest = function registerRemoveDialogTest(): void {
    test("removes nodes only after confirmation and navigates off drilled paths", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseRemoveDialogs);
    });
  },
  registerShellFailureTest = function registerShellFailureTest(): void {
    test("covers, clears, and edits shells report failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await runCoverWithoutDisplayNode();

        const { result, tree } = setup();

        await assertCoverAndClearFailures(result, tree);
        await assertFailedShellEdit();
      });
    });
  };

describe("useShowcaseActions dialogs and removal", () => {
  registerNameDialogTest();
  registerDuplicateDialogTest();
  registerRemoveDialogTest();
  registerShellFailureTest();
});
