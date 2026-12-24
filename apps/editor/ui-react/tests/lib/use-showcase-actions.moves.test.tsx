import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import showcaseActionsExercisesModule from "./use-showcase-actions.exercises";
import showcaseActionsSupportModule from "./use-showcase-actions.support";

vi.mock("../../src/lib/api", async () => {
  const { default: apiMock } = await import("./use-showcase-actions.api");
  return { default: apiMock };
});

const {
    CHILD_NOTE_NODE_ID,
    ROOT_NOTE_NODE_ID,
    api,
    buildNodes,
    setup,
    setupTest,
  } = showcaseActionsSupportModule,
  {
    assertAddRequiresTarget,
    assertCategoryMoveRefused,
    assertFailedAddReports,
    exerciseGroupingMoveOut,
  } = showcaseActionsExercisesModule,
  exerciseInvalidMoveLevels =
    async function exerciseInvalidMoveLevels(): Promise<void> {
      const { result, tree } = setup(),
        nodes = buildNodes(),
        [note] = nodes.slice(2);

      await expect(
        result.current.actions.handleMoveNode(note.id, undefined, 0),
      ).resolves.toBe(false);
      expect(tree.setActionError).toHaveBeenLastCalledWith(
        "That card needs a category or grouping.",
      );
      await expect(
        result.current.actions.handleMoveNode(note.id, CHILD_NOTE_NODE_ID, 0),
      ).resolves.toBe(false);
      expect(tree.setActionError).toHaveBeenLastCalledWith(
        "That level can't hold items.",
      );
    },
  registerCategoryMoveTest = function registerCategoryMoveTest(): void {
    test("validates category move placements and reports the refusal", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree, toastShow } = setup();

        await assertCategoryMoveRefused(result, tree, toastShow);
      });
    });
  },
  registerInvalidMoveTest = function registerInvalidMoveTest(): void {
    test("rejects moves to missing levels and invalid parents", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseInvalidMoveLevels);
    });
  },
  registerSelfMoveTest = function registerSelfMoveTest(): void {
    test("rejects moving a grouping inside itself", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree } = setup(),
          nodes = buildNodes(),
          [, grouping] = nodes;

        await expect(
          result.current.actions.handleMoveNode(grouping.id, grouping.id, 0),
        ).resolves.toBe(false);
        expect(tree.setActionError).toHaveBeenLastCalledWith(
          "A grouping can't move inside itself.",
        );
        expect(api.moveNode).not.toHaveBeenCalled();
      });
    });
  },
  registerMoveFailureTest = function registerMoveFailureTest(): void {
    test("reports a failed node move and restores the tree", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree, nodes } = setup();
        api.moveNode.mockRejectedValueOnce(new Error("move failed"));

        await act(async () => {
          await result.current.actions.handleMoveNode(ROOT_NOTE_NODE_ID, 2, 0);
        });

        expect(tree.setNodes).toHaveBeenCalledWith(nodes);
        expect(tree.reportActionError).toHaveBeenCalledWith(
          expect.any(Error),
          "Could not move the item.",
        );
      });
    });
  },
  registerGroupingMoveTest = function registerGroupingMoveTest(): void {
    test("steps out of groupings only when a destination level exists", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        exerciseGroupingMoveOut();

        expect(api.moveNode).not.toHaveBeenCalled();
      });
    });
  },
  registerAddTargetTest = function registerAddTargetTest(): void {
    test("validates add targets and reports failed adds", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await assertAddRequiresTarget();

        const { result, tree } = setup();

        await assertFailedAddReports(result, tree);
      });
    });
  };

describe("useShowcaseActions moves and adds", () => {
  registerCategoryMoveTest();
  registerInvalidMoveTest();
  registerSelfMoveTest();
  registerMoveFailureTest();
  registerGroupingMoveTest();
  registerAddTargetTest();
});
