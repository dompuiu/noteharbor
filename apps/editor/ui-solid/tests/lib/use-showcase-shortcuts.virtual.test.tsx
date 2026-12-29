import { describe, expect, test, vi } from "vitest";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import { renderHook } from "../support/solid-testing-library";
import showcaseGridFocusModule from "../../src/lib/showcase-grid-focus";
import useShowcaseShortcuts from "../../src/lib/use-showcase-shortcuts";

interface VirtualFixture {
  readonly cleanup: () => void;
  readonly isIndexRevealed: ReturnType<
    typeof vi.fn<(index: number) => boolean>
  >;
}

const { makeShowcaseNode } = fixturesModule,
  { registerShowcaseGridController } = showcaseGridFocusModule,
  NODE_COUNT = 6,
  PAGE_STEP = 4,
  LAST_INDEX = 5,
  PAGE_DOWN_INDEX = 4,
  makeNodes = function makeNodes(): ReturnType<typeof makeShowcaseNode>[] {
    return Array.from({ length: NODE_COUNT }, (_entry, index) => {
      const returnValue = makeShowcaseNode({
        id: index + 1,
        node_type: "note",
        note_id: index + 1,
      });
      return returnValue;
    });
  },
  createVirtualSection = function createVirtualSection(): {
    readonly grid: HTMLDivElement;
    readonly section: HTMLElement;
  } {
    const section = document.createElement("section"),
      grid = document.createElement("div");
    grid.dataset.showcaseVirtualGrid = "true";
    section.append(grid);
    document.body.append(section);
    return { grid, section };
  },
  registerGrid = function registerGrid(
    grid: LockedHTMLElement,
    nodes: readonly ReturnType<typeof makeShowcaseNode>[],
    isIndexRevealed: (index: number) => boolean,
  ): () => void {
    return registerShowcaseGridController(grid, {
      pageStep: () => PAGE_STEP,
      readItems: () => nodes,
      revealIndex: isIndexRevealed,
      revealNode: () => true,
    });
  },
  renderVirtualShortcuts = function renderVirtualShortcuts(
    section: LockedHTMLElement,
    nodes: readonly ReturnType<typeof makeShowcaseNode>[],
  ): void {
    renderHook(() => {
      const returnValue = useShowcaseShortcuts({
        drillDepth: 0,
        enabled: true,
        nodesRef: { current: nodes },
        onAddAfter: vi.fn<() => void>(),
        onNavigateUp: vi.fn<() => void>(),
        onShowHelp: vi.fn<() => void>(),
        sectionRef: { current: section },
      });
      return returnValue;
    });
  },
  setupVirtualGrid = function setupVirtualGrid(): VirtualFixture {
    const nodes = makeNodes(),
      { grid, section } = createVirtualSection(),
      isIndexRevealed = vi.fn<(index: number) => boolean>(() => true),
      unregister = registerGrid(
        domTypeGuards.requireHTMLElement(grid),
        nodes,
        isIndexRevealed,
      );
    renderVirtualShortcuts(domTypeGuards.requireHTMLElement(section), nodes);
    return {
      cleanup: (): void => {
        unregister();
        section.remove();
      },
      isIndexRevealed,
    };
  },
  pressNavigation = function pressNavigation(): void {
    dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
    dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown" }));
  };

describe("useShowcaseShortcuts with a virtual grid", () => {
  test("walks, pages and jumps to the ends across unmounted cards", () => {
    expect.hasAssertions();

    const fixture = setupVirtualGrid();
    pressNavigation();

    expect(fixture.isIndexRevealed.mock.calls).toStrictEqual([
      [0],
      [LAST_INDEX],
      [PAGE_DOWN_INDEX],
    ]);

    fixture.cleanup();
  });
});
