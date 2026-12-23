import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useShowcaseTree from "../../src/lib/use-showcase-tree";

var { makeCategory, makeShowcaseNode } = fixturesModule;

const api = vi.hoisted(() => {
    const returnValue = {
      deleteCategory: vi.fn(),
      getCategories: vi.fn(),
      getShowcaseTree: vi.fn(),
      reorderNodes: vi.fn(),
    };
    return returnValue;
  }),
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
    {
      const { result } = renderHook(() =>
        useShowcaseTree({ showcaseId: 1, toastHost: undefined }),
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.nodes).toStrictEqual([node]);
      expect(result.current.categories).toHaveLength(1);
    }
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
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useShowcaseTree loading", () => {
  test("stops loading without fetching for an invalid showcase id", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() =>
        useShowcaseTree({ showcaseId: 0, toastHost: undefined }),
      );

      expect(result.current.loading).toBe(false);
      expect(result.current.nodes).toStrictEqual([]);
      expect(api.getShowcaseTree).not.toHaveBeenCalled();
    });
  });

  test("loads nodes and categories and ignores a load that finishes after unmount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const node = makeShowcaseNode({ id: 2 });
      await expectLoadedShowcaseTree(node);
      expectLateLoadIgnored(node);

      expect(api.getCategories).toHaveBeenCalled();
    });
  });

  test("reports load failures with the fallback message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      api.getShowcaseTree.mockRejectedValueOnce("offline");
      const { result } = renderHook(() =>
        useShowcaseTree({ showcaseId: 1, toastHost: undefined }),
      );

      await waitFor(() => {
        expect(result.current.loadError).toBe("Could not load the showcase.");
      });
    });
  });
});

describe("useShowcaseTree writes", () => {
  test("ignores a server node without an id and patches a real one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const child = makeShowcaseNode({ id: 6, node_type: "note" });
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
      {
        const { result } = renderHook(() =>
          useShowcaseTree({ showcaseId: 1, toastHost: undefined }),
        );
        await waitFor(() => {
          expect(result.current.loading).toBe(false);
        });

        act(() => {
          result.current.replaceServerNode(makeShowcaseNode({ id: 0 }));
          result.current.replaceServerNode(
            makeShowcaseNode({ id: 5, name: "Renamed" }),
          );
        });

        expect(result.current.nodes[0]?.name).toBe("Renamed");
        expect(result.current.nodes[0]?.children).toStrictEqual([child]);
      }
    });
  });

  test("placeCreated ignores empty batches and appends at the top level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = renderHook(() =>
        useShowcaseTree({ showcaseId: 1, toastHost: undefined }),
      );
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.placeCreated(undefined, undefined, []);
      });

      expect(api.reorderNodes).not.toHaveBeenCalled();

      {
        const created = makeShowcaseNode({ id: 7, node_type: "note" });
        await act(async () => {
          await result.current.placeCreated(undefined, undefined, [created]);
        });

        expect(result.current.nodes).toStrictEqual([created]);
      }
    });
  });

  test("placeCreated refetches after a failed reorder and reports the error", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const toastShow = vi.fn(),
        current = makeShowcaseNode({ id: 2 }),
        created = makeShowcaseNode({ id: 7 });
      mockFailedReorderTree(current);
      {
        const { result } = renderHook(() => {
          const returnValue = useShowcaseTree({
            showcaseId: 1,
            toastHost: {
              current: {
                show: (
                  message: LockedReactNode,
                  tone?: "success" | "danger" | "info",
                ) => {
                  toastShow(message, tone);
                },
              },
            },
          });
          return returnValue;
        });
        await waitFor(() => {
          expect(result.current.loading).toBe(false);
        });

        await act(async () => {
          await result.current.placeCreated(undefined, 2, [created]);
        });

        expect(toastShow).toHaveBeenCalledWith("reorder failed", "danger");
        expect(result.current.actionError).toBe("reorder failed");
        expect(result.current.nodes).toStrictEqual([current]);
      }
    });
  });

  test("placeCreated keeps the action error when the refetch also fails", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const created = makeShowcaseNode({ id: 7 });
      api.reorderNodes.mockRejectedValueOnce(new Error("reorder failed"));
      api.getShowcaseTree
        .mockResolvedValueOnce({ nodes: [], showcase_id: 1 })
        .mockRejectedValueOnce(new Error("refetch failed"));
      {
        const { result } = renderHook(() =>
          useShowcaseTree({ showcaseId: 1, toastHost: undefined }),
        );
        await waitFor(() => {
          expect(result.current.loading).toBe(false);
        });

        await act(async () => {
          await result.current.placeCreated(undefined, 1, [created]);
        });

        expect(result.current.actionError).toBe("reorder failed");
      }
    });
  });

  test("refreshCategoryPool keeps the current pool on failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      api.getCategories
        .mockResolvedValueOnce({ categories: [] })
        .mockRejectedValueOnce(new Error("pool down"));
      const { result } = renderHook(() =>
        useShowcaseTree({ showcaseId: 1, toastHost: undefined }),
      );
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.refreshCategoryPool();
      });

      expect(result.current.actionError).toBe("");
    });
  });
});
