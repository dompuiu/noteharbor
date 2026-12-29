/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/sort-imports, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-function-scoping, unicorn-js/prefer-smaller-scope, unicorn/no-useless-undefined, vitest/padding-around-all -- The focused duplicate-tree coverage test uses one hoisted API mock and a deferred response. */
import { describe, expect, test, vi } from "vitest";
import { renderHook, waitFor } from "../support/solid-testing-library";
import apiModule from "../../src/lib/api";
import deferred from "../support/deferred";
import duplicateDialogTree from "../../src/components/showcase-duplicate-dialog-tree";
import fixturesModule from "../support/fixtures";
import solidHarness from "../support/solid-harness";

vi.mock("../../src/lib/api", () => ({
  default: {
    getShowcaseTree: vi.fn(),
  },
}));

type TreeReturn = ReturnType<typeof duplicateDialogTree.useDuplicateDialogTree>;

const { getShowcaseTree } = apiModule,
  { makeShowcase, makeShowcaseNode } = fixturesModule,
  { resolveStagedWrites } = solidHarness,
  treeReturnsInactiveScenario =
    async function treeReturnsInactiveScenario(): Promise<void> {
      const source = makeShowcaseNode({
          id: 5,
          name: "Group",
          node_type: "grouping",
        }),
        showcases = [makeShowcase({ id: 1, name: "Target" })],
        payload = {
          nodes: [
            makeShowcaseNode({
              id: 7,
              name: "Category",
              node_type: "category",
            }),
          ],
          showcase_id: 1,
        },
        pendingTree = deferred<typeof payload>(),
        state: { tree?: TreeReturn } = {};
      vi.mocked(getShowcaseTree).mockReturnValue(pendingTree.promise);

      const { unmount } = renderHook(() => {
        const slugs = duplicateDialogTree.useDuplicateDialogSlugs(() => source),
          selection = duplicateDialogTree.useDuplicateDialogSelection(
            () => source,
            () => showcases,
            () => slugs.isGrouping,
          ),
          tree = duplicateDialogTree.useDuplicateDialogTree(slugs, selection);
        state.tree = tree;
        return tree;
      });

      await waitFor(() => {
        expect(getShowcaseTree).toHaveBeenCalledWith(1);
      });
      expect(state.tree?.tree.status).toBe("loading");
      unmount();
      pendingTree.resolve(payload);
      await pendingTree.promise;
      await resolveStagedWrites();
      expect(state.tree?.tree.status).toBe("loading");
    };

describe("showcase coverage g4 duplicate dialog tree", () => {
  test("ignores a tree response after the dialog unmounts", async () => {
    expect.hasAssertions();

    await treeReturnsInactiveScenario();
  });
});
