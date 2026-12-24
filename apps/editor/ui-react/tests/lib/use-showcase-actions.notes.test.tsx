import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import showcaseActionsReplaceModule from "./use-showcase-actions.replace";
import showcaseActionsSupportModule from "./use-showcase-actions.support";

vi.mock("../../src/lib/api", async () => {
  const { default: apiMock } = await import("./use-showcase-actions.api");
  return { default: apiMock };
});

const { CHILD_NOTE_NODE_ID, api, note30, note31, setup, setupTest } =
    showcaseActionsSupportModule,
  {
    assertUnconvertedReplaceRefetches,
    findSiblingUndo,
    setupAndRunSiblingReplace,
  } = showcaseActionsReplaceModule,
  exerciseOwnershipRollback =
    async function exerciseOwnershipRollback(): Promise<void> {
      const { result, tree, toastShow } = setup();
      api.updateNote.mockRejectedValueOnce(new Error("owned failed"));

      await act(async () => {
        result.current.actions.handleOwnershipToggle(
          note30,
          false,
          CHILD_NOTE_NODE_ID,
        );
        await Promise.resolve();
      });

      expect(tree.setNodes).toHaveBeenCalled();
      expect(toastShow).toHaveBeenCalledWith("owned failed", "danger");
    },
  exerciseReplaceGuards =
    async function exerciseReplaceGuards(): Promise<void> {
      const { result } = setup();
      await act(async () => {
        await result.current.actions.handleReplaceNode([note31.id]);
      });

      {
        const withTarget = setup({ dialogs: { replaceNodeId: 3 } });
        await act(async () => {
          await withTarget.result.current.actions.handleReplaceNode([]);
        });
      }

      expect(api.updateNode).not.toHaveBeenCalled();
    },
  exerciseMissingSiblingTarget =
    async function exerciseMissingSiblingTarget(): Promise<void> {
      const none = setup();
      await act(async () => {
        await none.result.current.actions.handleSiblingReplace(note31);
      });

      expect(api.updateNode).not.toHaveBeenCalled();

      none.unmount();
    },
  exerciseFailingSiblingReplace =
    async function exerciseFailingSiblingReplace(): Promise<void> {
      const failing = setup({ dialogs: { siblingTrayNodeId: 3 } });
      api.updateNode.mockRejectedValueOnce(new Error("swap failed"));
      await act(async () => {
        await failing.result.current.actions.handleSiblingReplace(note31);
      });

      expect(failing.tree.reportActionError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not replace the note.",
      );
    },
  exerciseSiblingFailure =
    async function exerciseSiblingFailure(): Promise<void> {
      await exerciseMissingSiblingTarget();
      await exerciseFailingSiblingReplace();
    },
  exerciseSiblingUndoFailure =
    async function exerciseSiblingUndoFailure(): Promise<void> {
      const { dialogs, toastShow } = await setupAndRunSiblingReplace();

      expect(dialogs.setSiblingTrayNodeId).toHaveBeenCalledWith(undefined);

      {
        const undo = findSiblingUndo(toastShow);

        api.updateNode.mockRejectedValueOnce(new Error("undo failed"));
        await act(async () => {
          undo.onClick();
          await Promise.resolve();
        });
      }

      expect(toastShow).toHaveBeenCalledWith("undo failed", "danger");
    },
  registerOwnershipRollbackTest =
    function registerOwnershipRollbackTest(): void {
      test("rolls back ownership and shows the API error", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, exerciseOwnershipRollback);
      });
    },
  registerReplaceGuardTest = function registerReplaceGuardTest(): void {
    test("replace requires a target and a note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseReplaceGuards);
    });
  },
  registerUnconvertedReplaceTest =
    function registerUnconvertedReplaceTest(): void {
      test("replace refetches the tree when the write does not convert the node", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          await assertUnconvertedReplaceRefetches();
        });
      });
    },
  registerSiblingFailureTest = function registerSiblingFailureTest(): void {
    test("sibling replace ignores missing targets and reports write failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseSiblingFailure);
    });
  },
  registerSiblingUndoTest = function registerSiblingUndoTest(): void {
    test("sibling replace offers undo and reports a failed undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseSiblingUndoFailure);
    });
  };

describe("useShowcaseActions note ownership and replacement", () => {
  registerOwnershipRollbackTest();
  registerReplaceGuardTest();
  registerUnconvertedReplaceTest();
  registerSiblingFailureTest();
  registerSiblingUndoTest();
});
