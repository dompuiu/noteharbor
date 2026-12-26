import { describe, expect, test, vi } from "vitest";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import showcaseGridFocusModule from "../../src/lib/showcase-grid-focus";

interface RegistryView {
  readonly add: LockedHTMLElement;
  readonly root: LockedElement;
}

interface RegistryFixture extends RegistryView {
  readonly add: LockedHTMLElement;
  readonly cleanup: () => void;
  readonly grid: LockedHTMLElement;
  readonly isIndexRevealed: ReturnType<
    typeof vi.fn<(index: number) => boolean>
  >;
  readonly isNodeRevealed: ReturnType<
    typeof vi.fn<(nodeId: number, selector?: string) => boolean>
  >;
  readonly root: LockedElement;
}

const { makeShowcaseNode } = fixturesModule,
  {
    isShowcaseGridNodeRevealed,
    listShowcaseStops,
    parseShowcaseNodeIdSelector,
    registerShowcaseGridController,
    stopIndexForCard,
  } = showcaseGridFocusModule,
  FIRST_NODE_ID = 31,
  SECOND_NODE_ID = 32,
  THIRD_NODE_ID = 33,
  UNKNOWN_NODE_ID = 99,
  PAGE_STEP = 3,
  node = function node(id: number): ReturnType<typeof makeShowcaseNode> {
    return makeShowcaseNode({ id, node_type: "note", note_id: id });
  },
  createNodes = function createNodes(): readonly ReturnType<
    typeof makeShowcaseNode
  >[] {
    return [node(FIRST_NODE_ID), node(SECOND_NODE_ID), node(THIRD_NODE_ID)];
  },
  createVirtualGrid = function createVirtualGrid(): {
    readonly add: HTMLButtonElement;
    readonly grid: HTMLDivElement;
    readonly root: HTMLElement;
  } {
    const root = document.createElement("section"),
      grid = document.createElement("div"),
      add = document.createElement("button");
    grid.dataset.showcaseVirtualGrid = "true";
    add.setAttribute("class", "showcase-ghost-add");
    grid.append(add);
    root.append(grid);
    document.body.append(root);
    return { add, grid, root };
  },
  registerController = function registerController(
    grid: LockedHTMLElement,
    isIndexRevealed: (index: number) => boolean,
    isNodeRevealed: (nodeId: number, selector?: string) => boolean,
  ): () => void {
    return registerShowcaseGridController(grid, {
      pageStep: (): number => PAGE_STEP,
      readItems: createNodes,
      revealIndex: isIndexRevealed,
      revealNode: isNodeRevealed,
    });
  },
  createCleanup = function createCleanup(
    unregister: () => void,
    root: LockedHTMLElement,
  ): () => void {
    return (): void => {
      unregister();
      root.remove();
    };
  },
  createRegistrySpies = function createRegistrySpies(): {
    readonly isIndexRevealed: ReturnType<
      typeof vi.fn<(index: number) => boolean>
    >;
    readonly isNodeRevealed: ReturnType<
      typeof vi.fn<(nodeId: number, selector?: string) => boolean>
    >;
  } {
    return {
      isIndexRevealed: vi.fn<(index: number) => boolean>(() => true),
      isNodeRevealed: vi.fn<(nodeId: number, selector?: string) => boolean>(
        () => true,
      ),
    };
  },
  setupRegistry = function setupRegistry(): Readonly<RegistryFixture> {
    const { add, grid, root } = createVirtualGrid(),
      { isIndexRevealed, isNodeRevealed } = createRegistrySpies(),
      unregister = registerController(
        domTypeGuards.requireHTMLElement(grid),
        isIndexRevealed,
        isNodeRevealed,
      );
    return {
      add: domTypeGuards.requireHTMLElement(add),
      cleanup: createCleanup(
        unregister,
        domTypeGuards.requireHTMLElement(root),
      ),
      grid: domTypeGuards.requireHTMLElement(grid),
      isIndexRevealed,
      isNodeRevealed,
      root: domTypeGuards.requireElement(root),
    };
  },
  listStops = function listStops(
    root: LockedElement,
  ): ReturnType<typeof listShowcaseStops> {
    return listShowcaseStops(root);
  },
  expectVirtualStops = function expectVirtualStops(
    fixture: Readonly<RegistryView>,
  ): void {
    const stops = listStops(fixture.root);

    expect(stops.map((stop) => stop.nodeId)).toStrictEqual([
      FIRST_NODE_ID,
      SECOND_NODE_ID,
      THIRD_NODE_ID,
      undefined,
    ]);
    expect(stops.at(-1)?.element).toBe(fixture.add);
  },
  expectOffscreenReveal = function expectOffscreenReveal(
    fixture: Readonly<RegistryView>,
    isIndexRevealed: (index: number) => boolean,
    isNodeRevealed: (nodeId: number, selector?: string) => boolean,
  ): void {
    const stops = listStops(fixture.root);

    stops[2]?.focus();

    expect(isIndexRevealed).toHaveBeenCalledWith(2);
    expect(isShowcaseGridNodeRevealed(fixture.root, SECOND_NODE_ID)).toBe(true);
    expect(isNodeRevealed).toHaveBeenCalledWith(SECOND_NODE_ID, undefined);
  },
  expectSelectorParsing = function expectSelectorParsing(): void {
    expect(
      parseShowcaseNodeIdSelector(
        `.showcase-card[data-showcase-node-id="${SECOND_NODE_ID}"]`,
      ),
    ).toBe(SECOND_NODE_ID);
    expect(parseShowcaseNodeIdSelector(".showcase-ghost-add")).toBeUndefined();
  },
  expectCardMatching = function expectCardMatching(
    fixture: Readonly<RegistryView>,
  ): void {
    const card = document.createElement("button");
    card.setAttribute("class", "showcase-card");
    card.dataset.showcaseNodeId = String(SECOND_NODE_ID);

    expect(
      stopIndexForCard(
        listStops(fixture.root),
        domTypeGuards.requireHTMLElement(card),
      ),
    ).toBe(1);
    expect(isShowcaseGridNodeRevealed(fixture.root, UNKNOWN_NODE_ID)).toBe(
      false,
    );

    expectSelectorParsing();
  },
  expectCleanedUp = function expectCleanedUp(
    fixture: Readonly<RegistryView>,
  ): void {
    expect(listStops(fixture.root)).toStrictEqual([]);

    expect(isShowcaseGridNodeRevealed(fixture.root, FIRST_NODE_ID)).toBe(false);
  },
  runStopsScenario = function runStopsScenario(): void {
    const fixture = setupRegistry();
    expectVirtualStops(fixture);
    fixture.cleanup();
  },
  runRevealScenario = function runRevealScenario(): void {
    const fixture = setupRegistry();
    expectOffscreenReveal(
      fixture,
      fixture.isIndexRevealed,
      fixture.isNodeRevealed,
    );
    expectCardMatching(fixture);
    fixture.cleanup();
    expectCleanedUp(fixture);
  };

describe("showcase grid focus registry", () => {
  test("lists virtual card stops plus the add control", () => {
    expect.hasAssertions();

    runStopsScenario();
  });

  test("reveals, matches and drops controllers", () => {
    expect.hasAssertions();

    runRevealScenario();
  });
});
