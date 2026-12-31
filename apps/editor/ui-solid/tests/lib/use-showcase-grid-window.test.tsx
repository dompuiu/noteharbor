/* oxlint-disable eslint/complexity, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, vitest/padding-around-all -- Coverage scenarios stub animation frames and the resize observer. */
import { describe, expect, test, vi } from "vitest";
import FakeResizeObserver from "../support/fake-resize-observer";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import { renderHook } from "../support/solid-testing-library";
import showcaseGridWindowModule from "../../src/lib/use-showcase-grid-window";
import solidHarness from "../support/solid-harness";

const { useShowcaseGridWindow } = showcaseGridWindowModule,
  { resolveStagedWrites } = solidHarness,
  { makeShowcaseNode } = fixturesModule,
  DEFAULT_COLUMNS = 4,
  INITIAL_COLUMNS = 2,
  REFRESHED_COLUMNS = 3,
  ROW_GAP = 10,
  NODE_COUNT = 4,
  SETTLE_PASSES = 4,
  settle = async function settle(): Promise<void> {
    for (let pass = 0; pass < SETTLE_PASSES; pass += 1) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
      await resolveStagedWrites();
    }
  },
  makeNodes = function makeNodes(): readonly ReturnType<
    typeof makeShowcaseNode
  >[] {
    const nodes = [];
    for (let index = 1; index <= NODE_COUNT; index += 1) {
      nodes.push(
        makeShowcaseNode({ id: index, node_type: "note", note_id: index }),
      );
    }
    return nodes;
  },
  stubFrames = function stubFrames(): {
    readonly frames: Map<number, FrameRequestCallback>;
  } {
    let nextHandle = 1;
    const frames = new Map<number, FrameRequestCallback>();
    vi.stubGlobal(
      "requestAnimationFrame",
      (callback: FrameRequestCallback): number => {
        const handle = nextHandle;
        nextHandle += 1;
        frames.set(handle, callback);
        return handle;
      },
    );
    vi.stubGlobal("cancelAnimationFrame", (handle: number): void => {
      frames.delete(handle);
    });
    return { frames };
  },
  runFrames = function runFrames(
    frames: Map<number, FrameRequestCallback>,
  ): void {
    for (const [handle, callback] of frames) {
      frames.delete(handle);
      callback(0);
    }
  },
  expectStaticOptionsWithoutGrid =
    async function expectStaticOptionsWithoutGrid(): Promise<void> {
      const gridReference: LockedReferenceObject<
        LockedHTMLElement | undefined
      > = {
        current: undefined,
      };
      const hook = renderHook(() =>
        useShowcaseGridWindow({
          gridReference,
          isEnabled: true,
          items: [],
          layoutKey: "layout",
        }),
      );
      await settle();

      expect(hook.result.current.gridWindow).toMatchObject({
        columns: DEFAULT_COLUMNS,
        endIndex: 0,
        startIndex: 0,
      });
      hook.unmount();
    },
  expectResizeRefresh = async function expectResizeRefresh(): Promise<void> {
    const { frames } = stubFrames(),
      grid = document.createElement("div"),
      gridReference: LockedReferenceObject<LockedHTMLElement | undefined> = {
        current: undefined,
      },
      nodes = makeNodes();
    grid.style.gridTemplateColumns = `repeat(${INITIAL_COLUMNS}, minmax(0, 1fr))`;
    grid.style.rowGap = `${ROW_GAP}px`;
    document.body.append(grid);
    gridReference.current = domTypeGuards.requireHTMLElement(grid);
    FakeResizeObserver.instances.length = 0;
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);

    const hook = renderHook(() =>
      useShowcaseGridWindow({
        gridReference,
        isEnabled: (): boolean => true,
        items: (): readonly ReturnType<typeof makeShowcaseNode>[] => nodes,
        layoutKey: (): string => "layout",
      }),
    );
    await settle();

    expect(hook.result.current.gridWindow).toMatchObject({
      columns: INITIAL_COLUMNS,
      endIndex: NODE_COUNT,
    });

    grid.style.gridTemplateColumns = `repeat(${REFRESHED_COLUMNS}, minmax(0, 1fr))`;
    dispatchEvent(new Event("resize"));
    expect(frames.size).toBe(1);
    runFrames(frames);
    await settle();

    expect(hook.result.current.gridWindow).toMatchObject({
      columns: REFRESHED_COLUMNS,
      endIndex: NODE_COUNT,
    });

    hook.unmount();
    expect(FakeResizeObserver.instances[0]?.disconnected).toBe(true);
    grid.remove();
  };

describe("use showcase grid window coverage", () => {
  test("reads static option values and skips registration without a grid", async () => {
    expect.hasAssertions();
    await expectStaticOptionsWithoutGrid();
  });

  test("refreshes geometry when the resize listener fires", async () => {
    expect.hasAssertions();
    await expectResizeRefresh();
  });
});
