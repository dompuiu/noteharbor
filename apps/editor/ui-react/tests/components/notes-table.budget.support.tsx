import { act, render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import noteRowRenderCounterModule from "../support/note-row-render-counter";
import { vi } from "vitest";
import windowedVirtualizerModule from "../support/windowed-virtualizer";

const { makeCollection, makeImage, makeNote } = fixturesModule,
  { noteRowRenderCount, noteRowRenders, resetNoteRowRenders } =
    noteRowRenderCounterModule,
  { chooseFilterField } = filterBarModule,
  { virtualizerStats } = windowedVirtualizerModule,
  { getNotes } = apiModule,
  VIEWPORT_HEIGHT = 600,
  removeDragPreviews = function removeDragPreviews(): void {
    // A drag preview is a clone appended to the document body, outside React's
    // Tree, so it outlives the table that made it. Drop any before the next
    // Render so queries only ever see the mounted table.
    for (const preview of document.querySelectorAll(".table-drag-preview")) {
      preview.remove();
    }
  },
  setupViewport = function setupViewport(): void {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: VIEWPORT_HEIGHT,
      height: VIEWPORT_HEIGHT,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    virtualizerStats.renders = 0;
    resetNoteRowRenders();
    removeDragPreviews();
    setupViewport();
  },
  ROW_HEIGHT = 45,
  RENDER_BUDGET_ROWS = 60,
  LARGE_TABLE_ROWS = 200,
  SHORT_TABLE_ROWS = 3,
  MAX_DEFERRED_RENDERS = 3,
  MAX_FIND_ROW_RENDERS = 12,
  PAN_SCROLL_LEFT = 100,
  SCROLL_START_ROW = 80,
  MIN_VISIBLE_ROWS = 14,
  MAX_WINDOW_ROWS = 22,
  DROP_TARGET_ROW_ID = 5,
  ZEBRA_ROW_INDEX = 17,
  PAN_POINTER_ID = 7,
  PAN_POINTER_Y = 300,
  PAN_START_X = 900,
  PAN_MOVE_X = 800,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      ...overrides,
    });
  },
  manyNotes = function manyNotes(count: number): readonly DomainTypes.Note[] {
    return Array.from({ length: count }, (_, index) => note(index + 1));
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  scrollerFor = function scrollerFor(container: LockedHTMLElement): Element {
    return requireElement(
      container.querySelector(".table-scroll-x"),
      "table scroller",
    );
  },
  setScrollMetrics = function setScrollMetrics(scroller: LockedElement): void {
    Object.defineProperties(scroller, {
      clientHeight: {
        configurable: true,
        value: VIEWPORT_HEIGHT,
      },
      scrollHeight: {
        configurable: true,
        value: VIEWPORT_HEIGHT,
      },
    });
    dispatchEvent(new Event("resize"));
  },
  flushFrame = async function flushFrame(): Promise<void> {
    await act(async () => {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    });
  },
  scrollBy = async function scrollBy(
    scroller: LockedElement,
    offset: number,
  ): Promise<void> {
    act(() => {
      Reflect.set(scroller, "scrollTop", offset);
      scroller.dispatchEvent(new Event("scroll"));
    });
    await flushFrame();
  },
  pointerEvent = function pointerEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): {
    readonly effectAllowed: string;
    readonly getData: () => string;
    readonly setData: () => void;
    readonly setDragImage: () => void;
  } {
    return {
      effectAllowed: "",
      getData: vi.fn<() => string>(() => ""),
      setData: vi.fn<() => void>(),
      setDragImage: vi.fn<() => void>(),
    };
  },
  // `jsdom` has no real horizontal overflow, so the pan helpers are told the
  // Scroller is 1600 wide inside a 1000 viewport.
  armHorizontalOverflow = function armHorizontalOverflow(
    scroller: LockedElement,
  ): Element {
    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 1000,
      },
      scrollWidth: {
        configurable: true,
        value: 1600,
      },
    });
    Reflect.set(scroller, "scrollLeft", 0);
    return domTypeGuards.requireElement(scroller);
  },
  renderBudgetTable = async function renderBudgetTable(
    notes: readonly DomainTypes.Note[] = manyNotes(RENDER_BUDGET_ROWS),
  ): Promise<{ container: HTMLElement }> {
    vi.mocked(getNotes).mockResolvedValue({ notes });
    const { container } = renderTable();
    await screen.findByText("NOTE-1");
    return { container };
  },
  setupBudgetTable = async function setupBudgetTable(
    notes: readonly DomainTypes.Note[] = manyNotes(RENDER_BUDGET_ROWS),
  ): Promise<{ container: HTMLElement }> {
    const { container } = await renderBudgetTable(notes);
    setScrollMetrics(scrollerFor(container));
    await flushFrame();
    return { container };
  },
  resetRenderCounters = function resetRenderCounters(): void {
    resetNoteRowRenders();
    virtualizerStats.measureElementCalls = 0;
  },
  resetBudgetRenderCounters = function resetBudgetRenderCounters(): void {
    resetNoteRowRenders();
    virtualizerStats.renders = 0;
    virtualizerStats.measureElementCalls = 0;
  },
  resetScrollRenderCounters = function resetScrollRenderCounters(): void {
    resetNoteRowRenders();
    virtualizerStats.renders = 0;
  },
  budgetSupport = {
    DROP_TARGET_ROW_ID,
    LARGE_TABLE_ROWS,
    MAX_DEFERRED_RENDERS,
    MAX_FIND_ROW_RENDERS,
    MAX_WINDOW_ROWS,
    MIN_VISIBLE_ROWS,
    PAN_MOVE_X,
    PAN_POINTER_ID,
    PAN_POINTER_Y,
    PAN_SCROLL_LEFT,
    PAN_START_X,
    RENDER_BUDGET_ROWS,
    ROW_HEIGHT,
    SCROLL_START_ROW,
    SHORT_TABLE_ROWS,
    VIEWPORT_HEIGHT,
    ZEBRA_ROW_INDEX,
    armHorizontalOverflow,
    chooseFilterField,
    dragEvent,
    flushFrame,
    getNotes,
    makeCollection,
    makeDataTransfer,
    makeImage,
    makeNote,
    manyNotes,
    note,
    noteRowRenderCount,
    noteRowRenders,
    pointerEvent,
    renderBudgetTable,
    renderTable,
    requireElement,
    resetBudgetRenderCounters,
    resetNoteRowRenders,
    resetRenderCounters,
    resetScrollRenderCounters,
    scrollBy,
    scrollerFor,
    setScrollMetrics,
    setupBudgetTable,
    setupTest,
    virtualizerStats,
  };

export default budgetSupport;
