/* oxlint-disable eslint/complexity, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, vitest/max-expects, vitest/padding-around-all -- Coverage scenarios share the reveal fixture and assertions. */
import { describe, expect, test, vi } from "vitest";
import { createSignal, flush } from "solid-js";
import domTypeGuards from "../../src/lib/dom-guards";
import showcaseGridLayoutModule from "../../src/lib/showcase-grid-layout";
import showcaseGridWindowRevealModule from "../../src/lib/showcase-grid-window-reveal";
import fixturesModule from "../support/fixtures";
import type ShowcaseGridWindowTypes from "../../src/lib/showcase-grid-window-types";

type GridWindowMeasurements = ShowcaseGridWindowTypes["GridWindowMeasurements"];
type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type PendingFocus = ShowcaseGridWindowTypes["PendingFocus"];

const { makeShowcaseNode } = fixturesModule,
  { initialGridWindow } = showcaseGridLayoutModule,
  { buildFocusController } = showcaseGridWindowRevealModule,
  FIRST_NODE_ID = 31,
  SECOND_NODE_ID = 32,
  THIRD_NODE_ID = 33,
  FOURTH_NODE_ID = 34,
  UNKNOWN_NODE_ID = 999,
  COLUMNS = 2,
  THREE_COLUMNS = 3,
  DEFAULT_HEIGHT = 100,
  GAP = 10,
  MEASURED_FIRST_ROW = 210,
  EXPECTED_DEFAULT_PAGE_STEP = 18,
  EXPECTED_ZERO_VIEWPORT_PAGE_STEP = 9,
  node = function node(id: number): ReturnType<typeof makeShowcaseNode> {
    return makeShowcaseNode({ id, node_type: "note", note_id: id });
  },
  createMeasurements = function createMeasurements(): GridWindowMeasurements {
    return {
      columns: { current: COLUMNS },
      defaultHeight: { current: DEFAULT_HEIGHT },
      gap: { current: GAP },
      geometryReady: { current: false },
      heights: new Map<number, number>(),
      items: { current: undefined },
      layoutKey: { current: "" },
      scroller: { current: undefined },
    };
  },
  createRevealFixture = function createRevealFixture(
    items: readonly ReturnType<typeof makeShowcaseNode>[],
    grid: HTMLElement,
  ): {
    readonly controller: ReturnType<typeof buildFocusController>;
    readonly measurements: GridWindowMeasurements;
    readonly pendingFocus: LockedReferenceObject<PendingFocus | undefined>;
    readonly windowState: () => GridWindowState;
  } {
    const measurements = createMeasurements(),
      gridReference: LockedReferenceObject<LockedHTMLElement | undefined> = {
        current: domTypeGuards.requireHTMLElement(grid),
      },
      pendingFocus: LockedReferenceObject<PendingFocus | undefined> = {
        current: undefined,
      },
      [windowState, setWindow] = createSignal<GridWindowState>(
        initialGridWindow(0),
      ),
      context: ShowcaseGridWindowTypes["RevealContext"] = {
        gridReference,
        items,
        measurements: { current: measurements },
        pendingFocus,
        setWindow,
      };
    measurements.items.current = items;
    return {
      controller: buildFocusController({
        ...context,
        grid: domTypeGuards.requireHTMLElement(grid),
      }),
      measurements,
      pendingFocus,
      windowState,
    };
  },
  expectExistingCardFocused = function expectExistingCardFocused(): void {
    const grid = document.createElement("div"),
      card = document.createElement("button"),
      items = [node(FIRST_NODE_ID), node(SECOND_NODE_ID)];
    card.setAttribute("class", "showcase-card");
    card.dataset.showcaseNodeId = String(FIRST_NODE_ID);
    grid.append(card);
    document.body.append(grid);

    const fixture = createRevealFixture(items, grid);

    expect(fixture.controller.revealIndex(0)).toBe(true);
    expect(document.activeElement).toBe(card);
    expect(fixture.controller.revealNode(UNKNOWN_NODE_ID)).toBe(false);
    expect(fixture.controller.revealIndex(UNKNOWN_NODE_ID)).toBe(false);

    grid.remove();
  },
  expectOffscreenReveal = function expectOffscreenReveal(): void {
    const grid = document.createElement("div"),
      items = [
        node(FIRST_NODE_ID),
        node(SECOND_NODE_ID),
        node(THIRD_NODE_ID),
        node(FOURTH_NODE_ID),
      ];
    document.body.append(grid);

    const fixture = createRevealFixture(items, grid);

    expect(fixture.controller.revealIndex(3)).toBe(true);
    flush();
    expect(fixture.pendingFocus.current).toStrictEqual({
      index: 3,
      selector: `.showcase-card[data-showcase-node-id="${FOURTH_NODE_ID}"]`,
    });
    expect(fixture.windowState()).toMatchObject({
      columns: COLUMNS,
      endIndex: 4,
      startIndex: 0,
    });

    const stableWindow = fixture.windowState(),
      stablePending = fixture.pendingFocus.current;

    expect(fixture.controller.revealIndex(3)).toBe(true);
    flush();
    expect(fixture.windowState()).toBe(stableWindow);
    expect(fixture.pendingFocus.current).toStrictEqual(stablePending);

    grid.remove();
  },
  expectMissingRowsRejected = function expectMissingRowsRejected(): void {
    const grid = document.createElement("div");
    document.body.append(grid);

    const fixture = createRevealFixture([node(FIRST_NODE_ID)], grid);

    fixture.measurements.columns.current = 0;

    expect(fixture.controller.revealIndex(0)).toBe(false);
    expect(fixture.pendingFocus.current).toBeUndefined();
    expect(fixture.windowState()).toStrictEqual(initialGridWindow(0));

    grid.remove();
  },
  expectPageStep = function expectPageStep(): void {
    const grid = document.createElement("div");
    document.body.append(grid);

    const fixture = createRevealFixture([node(FIRST_NODE_ID)], grid);

    fixture.measurements.columns.current = THREE_COLUMNS;
    expect(fixture.controller.pageStep()).toBe(EXPECTED_DEFAULT_PAGE_STEP);

    vi.stubGlobal("innerHeight", 0);
    fixture.measurements.heights.set(0, MEASURED_FIRST_ROW);
    expect(fixture.controller.pageStep()).toBe(
      EXPECTED_ZERO_VIEWPORT_PAGE_STEP,
    );

    grid.remove();
  };

describe("showcase grid window reveal coverage", () => {
  test("focuses an existing card and rejects unknown node ids", () => {
    expect.hasAssertions();

    expectExistingCardFocused();
  });

  test("reveals offscreen rows and keeps the same window on repeat", () => {
    expect.hasAssertions();

    expectOffscreenReveal();
  });

  test("rejects missing rows and computes the controller page step", () => {
    expect.hasAssertions();

    expectMissingRowsRejected();
    expectPageStep();
  });
});
