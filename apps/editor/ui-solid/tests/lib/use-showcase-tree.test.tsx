/* oxlint-disable eslint/sort-imports -- The use-showcase-tree test suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "../support/solid-act";
import { renderHook, waitFor } from "../support/solid-testing-library";
import { describe, expect, test, vi } from "vitest";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import treeHelpers from "./use-showcase-tree-helpers";
import useShowcaseTree from "../../src/lib/use-showcase-tree";

const api = vi.hoisted(() => {
  const returnValue = {
    deleteCategory: vi.fn(),
    getCategories: vi.fn(),
    getShowcaseTree: vi.fn(),
    reorderNodes: vi.fn(),
  };
  return returnValue;
});

vi.mock("../../src/lib/api", () => ({ default: api }));

{
  const { makeCategory, makeShowcaseNode } = fixturesModule,
    { renderTree, renderToastTree, waitForLoadedTree } = treeHelpers,
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      api.getShowcaseTree.mockResolvedValue({ nodes: [], showcase_id: 1 });
      api.getCategories.mockResolvedValue({ categories: [] });
      api.reorderNodes.mockResolvedValue({ nodes: [] });
    },
    expectLoadedShowcaseTree = async function expectLoadedShowcaseTree(
      node: ReturnType<typeof makeShowcaseNode>,
    ): Promise<void> {
      api.getShowcaseTree.mockResolvedValueOnce({
        nodes: [node],
        showcase_id: 1,
      });
      api.getCategories.mockResolvedValueOnce({
        categories: [makeCategory({ id: 1 })],
      });
      const result = renderTree(1);
      await waitForLoadedTree(result);

      expect(result.current.nodes).toStrictEqual([node]);
      expect(result.current.categories).toHaveLength(1);
    },
    expectLateLoadIgnored = function expectLateLoadIgnored(
      node: ReturnType<typeof makeShowcaseNode>,
    ): void {
      const pendingTree = deferred<unknown>();
      api.getShowcaseTree.mockReturnValueOnce(pendingTree.promise);
      api.getCategories.mockResolvedValueOnce({ categories: [] });
      {
        const late = renderHook(() =>
          useShowcaseTree({ showcaseId: 2, toastHost: undefined }),
        );
        late.unmount();
      }
      act(() => {
        pendingTree.resolve({ nodes: [node], showcase_id: 2 });
      });
    },
    mockFailedReorderTree = function mockFailedReorderTree(
      current: ReturnType<typeof makeShowcaseNode>,
    ): void {
      api.getShowcaseTree
        .mockResolvedValueOnce({
          nodes: [current],
          showcase_id: 1,
        })
        .mockResolvedValueOnce({
          nodes: [current],
          showcase_id: 1,
        });
      api.reorderNodes.mockRejectedValueOnce(new Error("reorder failed"));
    },
    mockOldTree = function mockOldTree(
      child: ReturnType<typeof makeShowcaseNode>,
    ): void {
      api.getShowcaseTree.mockResolvedValueOnce({
        nodes: [
          makeShowcaseNode({
            children: [child],
            id: 5,
            name: "Old",
            node_type: "grouping",
          }),
        ],
        showcase_id: 1,
      });
    },
    verifyStopsLoadingWithoutFetchingForAn =
      function verifyStopsLoadingWithoutFetchingForAn(): void {
        const result = renderTree(0);

        expect(result.current.loading).toBe(false);
        expect(result.current.nodes).toStrictEqual([]);
        expect(api.getShowcaseTree).not.toHaveBeenCalled();
      },
    verifyLoadsNodesAndCategoriesAndIgnores =
      async function verifyLoadsNodesAndCategoriesAndIgnores(): Promise<void> {
        const node = makeShowcaseNode({ id: 2 });
        await expectLoadedShowcaseTree(node);
        expectLateLoadIgnored(node);

        expect(api.getCategories).toHaveBeenCalled();
      },
    verifyReportsLoadFailuresWithTheFallback =
      async function verifyReportsLoadFailuresWithTheFallback(): Promise<void> {
        api.getShowcaseTree.mockRejectedValueOnce("offline");
        const result = renderTree(1);
        await waitFor(() => {
          expect(result.current.loadError).toBe("Could not load the showcase.");
        });
      },
    verifyIgnoresAServerNodeWithoutAn =
      async function verifyIgnoresAServerNodeWithoutAn(): Promise<void> {
        const child = makeShowcaseNode({ id: 6, node_type: "note" });
        mockOldTree(child);
        {
          const result = renderTree(1);
          await waitForLoadedTree(result);
          act(() => {
            result.current.replaceServerNode(makeShowcaseNode({ id: 0 }));
            result.current.replaceServerNode(
              makeShowcaseNode({ id: 5, name: "Renamed" }),
            );
          });

          expect(result.current.nodes[0]?.name).toBe("Renamed");
          expect(result.current.nodes[0]?.children).toStrictEqual([child]);
        }
      },
    verifyPlaceCreatedIgnoresEmptyBatchesAndAppends =
      async function verifyPlaceCreatedIgnoresEmptyBatchesAndAppends(): Promise<void> {
        const result = renderTree(1),
          created = makeShowcaseNode({ id: 7, node_type: "note" });
        await waitForLoadedTree(result);
        await act(async () => {
          await result.current.placeCreated(undefined, undefined, []);
        });

        expect(api.reorderNodes).not.toHaveBeenCalled();

        await act(async () => {
          await result.current.placeCreated(undefined, undefined, [created]);
        });

        expect(result.current.nodes).toStrictEqual([created]);
      },
    verifyPlaceCreatedRefetchesAfterAFailedReorder =
      async function verifyPlaceCreatedRefetchesAfterAFailedReorder(): Promise<void> {
        const toastShow = vi.fn(),
          current = makeShowcaseNode({ id: 2 }),
          created = makeShowcaseNode({ id: 7 });
        mockFailedReorderTree(current);
        {
          const result = renderToastTree((message, tone) => {
            toastShow(message, tone);
          });
          await waitForLoadedTree(result);
          await act(async () => {
            await result.current.placeCreated(undefined, 2, [created]);
          });

          expect(toastShow).toHaveBeenCalledWith("reorder failed", "danger");
          expect(result.current.actionError).toBe("reorder failed");
          expect(result.current.nodes).toStrictEqual([current]);
        }
      },
    verifyPlaceCreatedKeepsTheActionErrorWhen =
      async function verifyPlaceCreatedKeepsTheActionErrorWhen(): Promise<void> {
        const created = makeShowcaseNode({ id: 7 });
        api.reorderNodes.mockRejectedValueOnce(new Error("reorder failed"));
        api.getShowcaseTree
          .mockResolvedValueOnce({ nodes: [], showcase_id: 1 })
          .mockRejectedValueOnce(new Error("refetch failed"));
        {
          const result = renderTree(1);
          await waitForLoadedTree(result);
          await act(async () => {
            await result.current.placeCreated(undefined, 1, [created]);
          });

          expect(result.current.actionError).toBe("reorder failed");
        }
      },
    verifyRefreshCategoryPoolKeepsTheCurrentPoolOn =
      async function verifyRefreshCategoryPoolKeepsTheCurrentPoolOn(): Promise<void> {
        api.getCategories
          .mockResolvedValueOnce({ categories: [] })
          .mockRejectedValueOnce(new Error("pool down"));
        const result = renderTree(1);
        await waitForLoadedTree(result);
        await act(async () => {
          await result.current.refreshCategoryPool();
        });

        expect(result.current.actionError).toBe("");
      };

  describe("useShowcaseTree loading 1", () => {
    test("stops loading without fetching for an invalid showcase id", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        verifyStopsLoadingWithoutFetchingForAn,
      );
    });

    test("loads nodes and categories and ignores a load that finishes after unmount", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        verifyLoadsNodesAndCategoriesAndIgnores,
      );
    });
  });

  describe("useShowcaseTree loading 2", () => {
    test("reports load failures with the fallback message", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        verifyReportsLoadFailuresWithTheFallback,
      );
    });
  });

  describe("useShowcaseTree writes 1", () => {
    test("ignores a server node without an id and patches a real one", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyIgnoresAServerNodeWithoutAn);
    });

    test("placeCreated ignores empty batches and appends at the top level", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        verifyPlaceCreatedIgnoresEmptyBatchesAndAppends,
      );
    });
  });

  describe("useShowcaseTree writes 2", () => {
    test("placeCreated refetches after a failed reorder and reports the error", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        verifyPlaceCreatedRefetchesAfterAFailedReorder,
      );
    });
  });

  describe("useShowcaseTree writes 3", () => {
    test("placeCreated keeps the action error when the refetch also fails", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        verifyPlaceCreatedKeepsTheActionErrorWhen,
      );
    });

    test("refreshCategoryPool keeps the current pool on failure", async () => {
      expect.hasAssertions();

      await runWithSetupModule(
        setupTest,
        verifyRefreshCategoryPoolKeepsTheCurrentPoolOn,
      );
    });
  });
}
