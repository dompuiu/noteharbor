/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- The showcase-items-grid virtual test suite mirrors the React scenarios and shares their fixtures and assertions; the window reuse scenario pushes the file and its describe block past the caps. */
import act from "../support/solid-act";
import { render } from "../support/solid-testing-library";
import { describe, expect, test, vi } from "vitest";
import type { ComponentProps } from "solid-js";
import MemoryRouter from "../support/memory-router";
import ShowcaseItemsGrid from "../../src/components/showcase-items-grid";
import fixturesModule from "../support/fixtures";
import showcaseGridFocusModule from "../../src/lib/showcase-grid-focus";

type GridProperties = ComponentProps<typeof ShowcaseItemsGrid>;

const { makeImage, makeNote, makeShowcaseNode } = fixturesModule,
  CARD_COUNT = 500,
  VISIBLE_LIMIT = 50,
  NODE_ID_OFFSET = 1000,
  FIRST_NODE_ID = "1001",
  SCROLLED_NODE_ID = "1045",
  LAST_NODE_ID = 1500,
  LAST_NODE_KEY = "1500",
  UNKNOWN_NODE_ID = 99_999,
  BEFORE_GHOST_INDEX = -2,
  VIEWPORT_HEIGHT = 600,
  GRID_HEIGHT = 10_000,
  SCROLL_TOP = 4000,
  SMALL_SCROLL_TOP = 1200,
  REUSED_NODE_ID = "1009",
  NEW_WINDOW_NODE_ID = "1024",
  GRID_WIDTH = 800,
  frontImage = makeImage({
    localPath: "/api/images/notes/1/front-thumb.jpg",
    type: "front",
    variant: "thumbnail",
  }),
  baseGridProperties: Omit<GridProperties, "items"> = {
    canDuplicate: false,
    catalogLayout: "labels",
    onAdd: vi.fn<() => void>(),
    onAddGroupingAfter: vi.fn<() => void>(),
    onAddNoteAfter: vi.fn<() => void>(),
    onAddShellAfter: vi.fn<() => void>(),
    onClearCover: vi.fn<() => void>(),
    onEditShell: vi.fn<() => void>(),
    onMove: vi.fn<() => boolean>(() => true),
    onOpenGrouping: vi.fn<() => void>(),
    onOpenNote: vi.fn<() => void>(),
    onOpenShell: vi.fn<() => void>(),
    onRemove: vi.fn<() => void>(),
    onRenameGrouping: vi.fn<() => void>(),
    onReorder: vi.fn<() => void>(),
    onSetCover: vi.fn<() => void>(),
    parent: undefined,
    photoSize: "small",
    reorderEnabled: true,
  },
  makeItems = function makeItems(): readonly ReturnType<
    typeof makeShowcaseNode
  >[] {
    return Array.from({ length: CARD_COUNT }, (_entry, index) => {
      const noteId = index + 1;
      return makeShowcaseNode({
        id: noteId + NODE_ID_OFFSET,
        node_type: "note",
        note: makeNote({
          catalog_number: `N${noteId}`,
          denomination: "1 leu",
          id: noteId,
          images: [frontImage],
          issue_date: "1917",
          updated_at: `rev-${noteId}`,
        }),
        note_id: noteId,
      });
    });
  },
  renderGrid = function renderGrid(): ReturnType<typeof render> {
    return render(() => (
      <MemoryRouter>
        <div
          class="screen-body"
          data-testid="scroller"
          style={{ "overflow-y": "auto" }}
        >
          <ShowcaseItemsGrid {...baseGridProperties} items={makeItems()} />
        </div>
      </MemoryRouter>
    ));
  },
  makeRect = function makeRect(top: number, height: number): LockedDOMRect {
    return {
      bottom: top + height,
      height,
      left: 0,
      right: GRID_WIDTH,
      toJSON: () => ({}),
      top,
      width: GRID_WIDTH,
      x: 0,
      y: top,
    };
  },
  nodeIdsIn = function nodeIdsIn(container: LockedHTMLElement): string[] {
    const nodes = [
      ...container.querySelectorAll<HTMLElement>("[data-showcase-node-id]"),
    ].map((node: LockedHTMLElement) => node.dataset.showcaseNodeId);
    return nodes.filter((id): id is string => id !== undefined);
  },
  expectMountedWindow = function expectMountedWindow(
    container: LockedHTMLElement,
  ): void {
    const cards = container.querySelectorAll(".showcase-card");

    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThan(VISIBLE_LIMIT);
    expect(
      container.querySelector('[data-showcase-virtual-grid="true"]'),
    ).not.toBeNull();
    expect(
      container.querySelectorAll(".showcase-grid-spacer").length,
    ).toBeGreaterThan(0);
  },
  expectLazyImages = function expectLazyImages(
    container: LockedHTMLElement,
  ): void {
    const images = container.querySelectorAll("img");

    expect(images.length).toBeLessThan(VISIBLE_LIMIT);
    expect(images[0]).toHaveAttribute("loading", "lazy");
    expect(images[0]).toHaveAttribute("decoding", "async");
  },
  nextFrame = async function nextFrame(): Promise<void> {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  },
  activeNodeKey = function activeNodeKey(): string | undefined {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) {
      return undefined;
    }
    return active.dataset.showcaseNodeId;
  },
  expectScrolledWindow = function expectScrolledWindow(
    scrolledIds: readonly string[],
  ): void {
    const uniqueIds = new Set(scrolledIds);

    expect(scrolledIds.length).toBeGreaterThan(0);
    expect(uniqueIds.size).toBeLessThan(VISIBLE_LIMIT);
    expect(scrolledIds).not.toContain(FIRST_NODE_ID);
    expect(scrolledIds).toContain(SCROLLED_NODE_ID);
  },
  configureScroller = function configureScroller(
    scroller: LockedHTMLElement,
    grid: LockedHTMLElement,
  ): void {
    let scrollTop = 0;
    Object.defineProperty(scroller, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
    });
    Reflect.set(scroller, "getBoundingClientRect", () =>
      makeRect(0, VIEWPORT_HEIGHT),
    );
    Reflect.set(grid, "getBoundingClientRect", () =>
      makeRect(-scrollTop, GRID_HEIGHT),
    );
  },
  scrollToOffset = async function scrollToOffset(
    scroller: LockedHTMLElement,
    grid: LockedHTMLElement,
    offset: number,
  ): Promise<void> {
    configureScroller(scroller, grid);
    await act(async () => {
      Reflect.set(scroller, "scrollTop", offset);
      scroller.dispatchEvent(new Event("scroll"));
      await nextFrame();
    });
  },
  scrollScenario = async function scrollScenario(): Promise<void> {
    const view = renderGrid(),
      scroller = view.getByTestId("scroller"),
      grid = view.getByTestId("showcase-grid");

    expect(nodeIdsIn(view.container)).toContain(FIRST_NODE_ID);

    await scrollToOffset(scroller, grid, SCROLL_TOP);

    expectScrolledWindow(nodeIdsIn(view.container));
  },
  syncScrollerGeometry = async function syncScrollerGeometry(
    scroller: LockedHTMLElement,
    grid: LockedHTMLElement,
  ): Promise<void> {
    configureScroller(scroller, grid);
    await act(async () => {
      scroller.dispatchEvent(new Event("scroll"));
      await nextFrame();
    });
  },
  cardElementFor = function cardElementFor(
    container: LockedHTMLElement,
    nodeId: string,
  ): LockedHTMLElement | null {
    return container.querySelector<HTMLElement>(
      `.showcase-card[data-showcase-node-id="${CSS.escape(nodeId)}"]`,
    );
  },
  expectWindowShiftReusesCards =
    async function expectWindowShiftReusesCards(): Promise<void> {
      const view = renderGrid(),
        scroller = view.getByTestId("scroller"),
        grid = view.getByTestId("showcase-grid");

      // The first window measure runs on the next timer tick.
      await act(async () => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        });
      });
      // eslint-disable-next-line eslint/one-var -- The measured card is read after the deferred first window sync.
      const mountedCard = cardElementFor(view.container, REUSED_NODE_ID);

      expect(mountedCard).not.toBeNull();
      expect(cardElementFor(view.container, NEW_WINDOW_NODE_ID)).toBeNull();

      await scrollToOffset(scroller, grid, SMALL_SCROLL_TOP);

      expect(cardElementFor(view.container, REUSED_NODE_ID)).toBe(mountedCard);
      expect(cardElementFor(view.container, NEW_WINDOW_NODE_ID)).not.toBeNull();
    },
  expectRevealedNode = function expectRevealedNode(
    container: LockedHTMLElement,
    scroller: LockedHTMLElement,
  ): void {
    expect(activeNodeKey()).toBe(LAST_NODE_KEY);
    expect(nodeIdsIn(container)).toContain(LAST_NODE_KEY);
    expect(
      showcaseGridFocusModule.isShowcaseGridNodeRevealed(
        scroller,
        UNKNOWN_NODE_ID,
      ),
    ).toBe(false);
  },
  revealNodeScenario = async function revealNodeScenario(): Promise<void> {
    const view = renderGrid(),
      scroller = view.getByTestId("scroller"),
      grid = view.getByTestId("showcase-grid"),
      selector = `.showcase-card[data-showcase-node-id="${LAST_NODE_ID}"]`;

    await syncScrollerGeometry(scroller, grid);
    act(() => {
      expect(
        showcaseGridFocusModule.isShowcaseGridNodeRevealed(
          scroller,
          LAST_NODE_ID,
          selector,
        ),
      ).toBe(true);
    });

    expectRevealedNode(view.container, scroller);
  },
  revealStopScenario = async function revealStopScenario(): Promise<void> {
    const view = renderGrid(),
      scroller = view.getByTestId("scroller"),
      grid = view.getByTestId("showcase-grid");

    await syncScrollerGeometry(scroller, grid);
    act(() => {
      showcaseGridFocusModule
        .listShowcaseStops(scroller)
        .at(BEFORE_GHOST_INDEX)
        ?.focus();
    });

    expect(activeNodeKey()).toBe(LAST_NODE_KEY);
  };

describe("showcase items grid virtualization", () => {
  test("mounts only the visible window and lazy images for a large grid", () => {
    expect.hasAssertions();

    const { container } = renderGrid();
    expectMountedWindow(container);
    expectLazyImages(container);
  });

  test("advances the window when the scroll container scrolls", async () => {
    expect.hasAssertions();

    await scrollScenario();
  });

  test("reuses mounted cards when the window shifts", async () => {
    expect.hasAssertions();

    await expectWindowShiftReusesCards();
  });
});

describe("showcase items grid virtualization focus", () => {
  test("reveals and focuses an off-screen card by node", async () => {
    expect.hasAssertions();

    await revealNodeScenario();
  });

  test("reveals and focuses an off-screen card by virtual stop", async () => {
    expect.hasAssertions();

    await revealStopScenario();
  });
});
