import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import showcaseActionsSupportModule from "./use-showcase-actions.support";

vi.mock("../../src/lib/api", async () => {
  const { default: apiMock } = await import("./use-showcase-actions.api");
  return { default: apiMock };
});

const {
    CATEGORY_NODE_ID,
    ROOT_NOTE_NODE_ID,
    api,
    buildNodes,
    makeShowcaseNode,
    setup,
    setupTest,
  } = showcaseActionsSupportModule,
  exerciseAddCategory = async function exerciseAddCategory(): Promise<void> {
    const { result, tree, refreshShowcases } = setup();

    api.createShowcaseNode.mockResolvedValueOnce({
      node: makeShowcaseNode({ id: 9, name: "New", node_type: "category" }),
    });
    await act(async () => {
      await result.current.actions.handleAddCategory("New");
    });

    expect(api.createShowcaseNode).toHaveBeenCalledWith(1, {
      name: "New",
      type: "category",
    });
    expect(tree.setNodes).toHaveBeenCalled();
    expect(tree.refreshCategoryPool).toHaveBeenCalled();
    expect(refreshShowcases).toHaveBeenCalled();
  },
  exerciseReorderFailure =
    async function exerciseReorderFailure(): Promise<void> {
      const { result, tree, nodes } = setup();
      api.reorderNodes.mockRejectedValueOnce(new Error("boom"));

      await act(async () => {
        await result.current.actions.handleReorder(undefined, [
          ROOT_NOTE_NODE_ID,
          2,
          CATEGORY_NODE_ID,
        ]);
      });

      expect(tree.setNodes).toHaveBeenCalledWith(nodes);
      expect(tree.reportActionError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not reorder the items.",
      );
    },
  registerCategoryNameTest = function registerCategoryNameTest(): void {
    test("validates category names", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        await expect(
          result.current.actions.handleAddCategory("  "),
        ).rejects.toThrow("Category name is required.");
        await expect(
          result.current.actions.handleAddCategory("romania"),
        ).rejects.toThrow("This category is already in the showcase.");
      });
    });
  },
  registerAddCategoryTest = function registerAddCategoryTest(): void {
    test("adds a category and refreshes the showcase", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseAddCategory);
    });
  },
  registerReorderFailureTest = function registerReorderFailureTest(): void {
    test("reports a reorder failure and restores the previous tree", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseReorderFailure);
    });
  },
  registerCategoryRangeTest = function registerCategoryRangeTest(): void {
    test("rejects out-of-range category reorders", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        await act(async () => {
          await result.current.actions.handleMoveCategory(buildNodes()[0], -1);
          await result.current.actions.handleMoveCategory(
            makeShowcaseNode({ id: 999 }),
            1,
          );
        });

        expect(api.reorderNodes).not.toHaveBeenCalled();
      });
    });
  };

describe("useShowcaseActions categories and reorder", () => {
  registerCategoryNameTest();
  registerAddCategoryTest();
  registerReorderFailureTest();
  registerCategoryRangeTest();
});
