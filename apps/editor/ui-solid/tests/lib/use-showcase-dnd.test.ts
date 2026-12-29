/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- The use-showcase-dnd test suite mirrors the React scenarios and shares their fixtures and assertions. */
import { createSignal, flush } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import fixturesModule from "../support/fixtures";
import { renderHook } from "../support/solid-testing-library";
import useShowcaseDnd from "../../src/lib/use-showcase-dnd";

type MoveNodeHandler = (
  sourceId: number,
  parentId: number | undefined,
  position: number,
) => Promise<boolean> | undefined;

interface DndOptions {
  readonly nodesRef: LockedReferenceObject<
    readonly ReturnType<typeof makeShowcaseNode>[]
  >;
  readonly onMoveNode: MoveNodeHandler;
}

interface DndFixture {
  readonly result: {
    readonly current: ReturnType<typeof useShowcaseDnd>;
  };
  readonly rerender: (properties: { readonly options: DndOptions }) => void;
}

const { makeShowcaseNode } = fixturesModule,
  GROUPING_ID = 10,
  SOURCE_ONE = 1,
  SOURCE_TWO = 2,
  APPEND_INDEX = 2,
  nodes: readonly ReturnType<typeof makeShowcaseNode>[] = [
    makeShowcaseNode({ id: 1, node_type: "note", note_id: 1 }),
    makeShowcaseNode({
      children: [
        makeShowcaseNode({ id: 2, node_type: "note", note_id: 2 }),
        makeShowcaseNode({ id: 3, node_type: "note", note_id: 3 }),
      ],
      id: GROUPING_ID,
      name: "Grouping",
      node_type: "grouping",
    }),
  ],
  makeMove = function makeMove(): ReturnType<typeof vi.fn<MoveNodeHandler>> {
    return vi.fn<MoveNodeHandler>();
  },
  setupHook = function setupHook(moveNode: MoveNodeHandler): DndFixture {
    const nodesReference = { current: nodes },
      [options, setOptions] = createSignal<DndOptions>({
        nodesRef: nodesReference,
        onMoveNode: moveNode,
      }),
      { result } = renderHook(() =>
        useShowcaseDnd({
          get nodesRef() {
            return options().nodesRef;
          },
          get onMoveNode() {
            return options().onMoveNode;
          },
        }),
      );
    return {
      rerender: (properties): void => {
        setOptions(properties.options);
        flush();
      },
      result,
    };
  },
  expectSubscriberLifecycle = function expectSubscriberLifecycle(): void {
    const { result } = setupHook(makeMove()),
      listener = vi.fn<() => void>(),
      unsubscribe = result.current.subscribe(listener);

    result.current.handleDragState({ sourceId: SOURCE_ONE });

    expect(result.current.getSnapshot()).toStrictEqual({
      sourceId: SOURCE_ONE,
    });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    result.current.handleDragState({ sourceId: SOURCE_ONE });

    expect(listener).toHaveBeenCalledTimes(1);
  },
  expectLevelDrop = function expectLevelDrop(): void {
    const moveNode = makeMove(),
      { result } = setupHook(moveNode);

    result.current.handleDragState({ sourceId: SOURCE_ONE });
    result.current.handleDropAtLevel(GROUPING_ID);

    expect(moveNode).toHaveBeenCalledTimes(1);
    expect(moveNode.mock.calls[0]?.[1]).toBe(GROUPING_ID);
    expect(moveNode.mock.calls[0]?.[2]).toBe(APPEND_INDEX);
    expect(result.current.getSnapshot()).toBeUndefined();
  },
  expectStableResult = function expectStableResult(): void {
    const moveNode = makeMove(),
      { rerender, result } = setupHook(moveNode),
      firstResult = result.current,
      nodesReference = { current: nodes };

    rerender({ options: { nodesRef: nodesReference, onMoveNode: moveNode } });

    expect(result.current).toBe(firstResult);
  },
  expectLatestMove = function expectLatestMove(): void {
    const firstMove = makeMove(),
      nextMove = makeMove(),
      { rerender, result } = setupHook(firstMove),
      nodesReference = { current: nodes };

    rerender({ options: { nodesRef: nodesReference, onMoveNode: nextMove } });
    result.current.handleDragState({ sourceId: SOURCE_TWO });
    result.current.handleDropAtLevel();

    expect(firstMove).not.toHaveBeenCalled();
    expect(nextMove.mock.calls[0]?.[1]).toBeUndefined();
  };

describe("useShowcaseDnd", () => {
  test("stores drag state and stops notifying unsubscribed listeners", () => {
    expect.hasAssertions();

    expectSubscriberLifecycle();
  });

  test("clears drag state after dropping at a level", () => {
    expect.hasAssertions();

    expectLevelDrop();
  });

  test("keeps stable handlers while reading the latest options", () => {
    expect.hasAssertions();

    expectStableResult();
    expectLatestMove();
  });
});
