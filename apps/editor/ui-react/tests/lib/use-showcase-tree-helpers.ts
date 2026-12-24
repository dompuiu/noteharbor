import { renderHook, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import useShowcaseTree from "../../src/lib/use-showcase-tree";

type TreeController = ReturnType<typeof useShowcaseTree>;

interface TreeResult {
  readonly current: {
    readonly actionError: TreeController["actionError"];
    readonly categories: TreeController["categories"];
    readonly loadError: TreeController["loadError"];
    readonly loading: TreeController["loading"];
    readonly nodes: TreeController["nodes"];
    readonly placeCreated: TreeController["placeCreated"];
    readonly refreshCategoryPool: TreeController["refreshCategoryPool"];
    readonly replaceServerNode: TreeController["replaceServerNode"];
  };
}

const { renderToastTree, renderTree, waitForLoadedTree } = {
    renderToastTree: (
      onShow: (
        message: LockedReactNode,
        tone?: "success" | "danger" | "info",
      ) => void,
    ): TreeResult => {
      const returnValue = renderHook(() => {
        const returnValue = useShowcaseTree({
          showcaseId: 1,
          toastHost: { current: { show: onShow } },
        });
        return returnValue;
      });
      return returnValue.result;
    },
    renderTree: (showcaseId: number): TreeResult => {
      const returnValue = renderHook(() =>
        useShowcaseTree({ showcaseId, toastHost: undefined }),
      );
      return returnValue.result;
    },
    waitForLoadedTree: async (result: TreeResult): Promise<void> => {
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    },
  },
  moduleExports = {
    renderToastTree,
    renderTree,
    waitForLoadedTree,
  };

export default moduleExports;
