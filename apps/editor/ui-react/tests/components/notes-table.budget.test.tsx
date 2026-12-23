import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ComponentType } from "react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import noteRowRenderCounterModule from "../support/note-row-render-counter";
import runWithSetupModule from "../support/run-with-setup";
import windowedVirtualizerModule from "../support/windowed-virtualizer";

// The shared budget harness: a windowed virtualizer (only the rows in the
// Viewport render) and a per-commit note-row render counter. The counter wraps
// The real memoized row, so a parent commit that leaves a row's props alone
// Does not count it.
interface ReadonlyAddedNodes {
  readonly [Symbol.iterator]: () => Iterator<Node>;
}

interface ReadonlyMutationRecord {
  readonly addedNodes: ReadonlyAddedNodes;
}

vi.mock("../../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("../support/windowed-virtualizer");

  return {
    default: makeWindowedVirtualizer({ overscan: 5, rowHeight: 45 }),
  };
});

vi.mock("../../src/components/note-row", async (importOriginal) => {
  const actual = await importOriginal<{
      default: ComponentType<{ note: DomainTypes.Note }>;
    }>(),
    {
      default: { trackNoteRows },
    } = await import("../support/note-row-render-counter");

  return {
    default: trackNoteRows(actual.default),
  };
});

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { makeCollection, makeImage, makeNote } = fixturesModule,
  { noteRowRenderCount, noteRowRenders, resetNoteRowRenders } =
    noteRowRenderCounterModule,
  { chooseFilterField } = filterBarModule,
  { virtualizerStats } = windowedVirtualizerModule,
  { getNotes } = apiModule,
  VIEWPORT_HEIGHT = 600,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    virtualizerStats.renders = 0;
    resetNoteRowRenders();
    // A drag preview is a clone appended to the document body, outside React's
    // Tree, so it outlives the table that made it. Drop any before the next
    // Render so queries only ever see the mounted table.
    for (const preview of document.querySelectorAll(".table-drag-preview")) {
      preview.remove();
    }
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
  serializedBudgetNotes =
    function serializedBudgetNotes(): readonly DomainTypes.Note[] {
      return manyNotes(RENDER_BUDGET_ROWS).map((item) => {
        const returnValue = {
          ...item,
          serial: `SER-${item.id}`,
        };
        return returnValue;
      });
    },
  findBudgetSearchInput =
    async function findBudgetSearchInput(): Promise<HTMLElement> {
      const input = await screen.findByRole("searchbox", {
        name: "Find notes in this view",
      });
      await flushFrame();
      return input;
    },
  enterFindQueryAndResetCounters =
    async function enterFindQueryAndResetCounters(
      user: UserEvent,
      input: LockedHTMLElement,
    ): Promise<void> {
      await user.type(domTypeGuards.requireElement(input), "SER-");
      await flushFrame();
      resetBudgetRenderCounters();
      await user.type(domTypeGuards.requireElement(input), "1");
    },
  gradingCompanyBudgetNotes =
    function gradingCompanyBudgetNotes(): readonly DomainTypes.Note[] {
      return manyNotes(RENDER_BUDGET_ROWS).map((item, index) => {
        let gradingCompanyValue = "PCGS";
        if (index % 2 === 0) {
          gradingCompanyValue = "PMG";
        }
        return {
          ...item,
          grading_company: gradingCompanyValue,
        };
      });
    },
  typeCompanyFilter = async function typeCompanyFilter(
    user: UserEvent,
  ): Promise<void> {
    await chooseFilterField(user, "Company");
    resetNoteRowRenders();
    await user.type(
      screen.getByRole("searchbox", { name: "Filter Company" }),
      "PMG{Enter}",
    );
  },
  expectRenderedRowsWithinVisibleCount =
    function expectRenderedRowsWithinVisibleCount(
      container: LockedHTMLElement,
    ): void {
      const visibleRows = container.querySelectorAll(
        ":scope tbody tr.table-row-link",
      ).length;

      expect(noteRowRenderCount()).toBeLessThanOrEqual(visibleRows);
    },
  panEvent = function panEvent(
    type: string,
    clientX: number,
    button: number,
  ): Event {
    return pointerEvent(type, {
      button,
      clientX,
      clientY: PAN_POINTER_Y,
      pointerId: PAN_POINTER_ID,
      pointerType: "mouse",
    });
  },
  beginPanAndResetCounters = function beginPanAndResetCounters(
    panSurface: LockedHTMLElement,
  ): void {
    resetScrollRenderCounters();
    act(() => {
      panSurface.dispatchEvent(panEvent("pointerdown", PAN_START_X, 0));
      panSurface.dispatchEvent(panEvent("pointermove", PAN_MOVE_X, -1));
    });
  },
  expectPanStarted = function expectPanStarted(scroller: LockedElement): void {
    expect(scroller.scrollLeft).toBe(PAN_SCROLL_LEFT);
    expect(scroller.classList.contains("is-panning")).toBe(true);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
    expect(noteRowRenderCount()).toBe(0);
    expect(virtualizerStats.renders).toBe(0);
  },
  dragPanBackToStart = function dragPanBackToStart(
    panSurface: LockedHTMLElement,
  ): void {
    act(() => {
      panSurface.dispatchEvent(panEvent("pointermove", PAN_START_X, -1));
    });
  },
  expectPanCleared = function expectPanCleared(scroller: LockedElement): void {
    expect(scroller.scrollLeft).toBe(0);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(false);
  },
  releasePan = function releasePan(panSurface: LockedHTMLElement): void {
    act(() => {
      panSurface.dispatchEvent(panEvent("pointerup", PAN_START_X, 0));
    });
  },
  expectPanningStopped = function expectPanningStopped(
    scroller: LockedElement,
  ): void {
    expect(scroller.classList.contains("is-panning")).toBe(false);
  },
  preparePanScenario = async function preparePanScenario(): Promise<{
    panSurface: HTMLElement;
    scroller: Element;
  }> {
    const { container } = await renderBudgetTable();
    {
      const scroller = armHorizontalOverflow(scrollerFor(container));
      setScrollMetrics(scroller);
      await flushFrame();
      return { panSurface: screen.getByText("NOTE-1"), scroller };
    }
  },
  expectPanGestureClears = function expectPanGestureClears(
    scroller: LockedElement,
    panSurface: LockedHTMLElement,
  ): void {
    beginPanAndResetCounters(panSurface);
    expectPanStarted(scroller);
    dragPanBackToStart(panSurface);
    expectPanCleared(scroller);
    releasePan(panSurface);
    expectPanningStopped(scroller);
  },
  expectWindowRowCount = function expectWindowRowCount(
    container: LockedHTMLElement,
  ): void {
    const rows = container.querySelectorAll(
      ":scope tbody tr.table-row-link",
    ).length;

    expect(rows).toBeGreaterThanOrEqual(MIN_VISIBLE_ROWS);
    expect(rows).toBeLessThanOrEqual(MAX_WINDOW_ROWS);
  },
  observeAddedTableRows = function observeAddedTableRows(
    container: LockedHTMLElement,
  ): { addedRows: HTMLElement[]; observer: MutationObserver } {
    const addedRows: HTMLElement[] = [],
      observer = new MutationObserver(
        (records: readonly ReadonlyMutationRecord[]) => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (
                node instanceof HTMLElement &&
                node.matches("tr.table-row-link")
              ) {
                addedRows.push(node);
              }
            }
          }
        },
      );
    observer.observe(
      requireElement(container.querySelector("tbody"), "tbody"),
      {
        childList: true,
        subtree: true,
      },
    );
    return { addedRows, observer };
  },
  expectScrollAddsOnlyWindowRows =
    async function expectScrollAddsOnlyWindowRows(
      container: LockedHTMLElement,
    ): Promise<void> {
      const { addedRows, observer } = observeAddedTableRows(container);
      await scrollBy(scrollerFor(container), 2 * ROW_HEIGHT);
      observer.disconnect();

      expect(addedRows.length).toBeLessThanOrEqual(2);
    },
  thumbnailBudgetNotes =
    function thumbnailBudgetNotes(): readonly DomainTypes.Note[] {
      return manyNotes(RENDER_BUDGET_ROWS).map((item, index) => {
        if (index === 0) {
          return {
            ...item,
            images: [
              makeImage({
                localPath: "/images/front-thumb.png",
                type: "front",
                variant: "thumbnail",
              }),
            ],
          };
        }
        return item;
      });
    },
  dispatchDragStartOnReorderHandle =
    function dispatchDragStartOnReorderHandle(): void {
      const dataTransfer = makeDataTransfer(),
        event = new Event("dragstart", { bubbles: true, cancelable: true });
      Object.assign(event, { dataTransfer });
      act(() => {
        screen.getByLabelText("Reorder NOTE-1").dispatchEvent(event);
      });
    },
  expectDragStartRepaintsOnlyDraggedRow =
    function expectDragStartRepaintsOnlyDraggedRow(
      container: LockedHTMLElement,
      dataTransfer: ReturnType<typeof makeDataTransfer>,
    ): void {
      resetScrollRenderCounters();
      act(() => {
        requireElement(
          container.querySelector('[aria-label="Reorder NOTE-1"]'),
          "reorder handle",
        ).dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });

      const renderedRowIds = new Set(noteRowRenders.ids);

      expect(renderedRowIds.size).toBeLessThanOrEqual(1);
      expect(virtualizerStats.renders).toBe(0);
    },
  expectDragOverTargetRepaintsTwoRows =
    function expectDragOverTargetRepaintsTwoRows(
      container: LockedHTMLElement,
      targetRow: LockedHTMLElement,
      dataTransfer: ReturnType<typeof makeDataTransfer>,
    ): void {
      resetNoteRowRenders();
      act(() => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });

      expect(new Set(noteRowRenders.ids)).toStrictEqual(
        new Set([1, DROP_TARGET_ROW_ID]),
      );
      expect(virtualizerStats.renders).toBe(0);
      expect(
        container.querySelectorAll(".table-drop-placeholder-row"),
      ).toHaveLength(1);
    },
  expectDragLeaveForPlaceholderKeepsRow =
    function expectDragLeaveForPlaceholderKeepsRow(
      container: LockedHTMLElement,
      targetRow: LockedHTMLElement,
      dataTransfer: ReturnType<typeof makeDataTransfer>,
    ): void {
      resetNoteRowRenders();
      act(() => {
        targetRow.dispatchEvent(
          dragEvent("dragleave", {
            clientY: 400,
            dataTransfer,
            relatedTarget: container.querySelector(
              ".table-drop-placeholder-row",
            ),
          }),
        );
      });

      expect(
        container.querySelectorAll(".table-drop-placeholder-row"),
      ).toHaveLength(1);
      expect(noteRowRenderCount()).toBe(0);
    },
  cancelActiveDrag = function cancelActiveDrag(
    container: LockedHTMLElement,
    targetRow: LockedHTMLElement,
    dataTransfer: ReturnType<typeof makeDataTransfer>,
  ): void {
    act(() => {
      targetRow.dispatchEvent(dragEvent("dragleave", { dataTransfer }));
    });
    const handle = requireElement(
      container.querySelector('[aria-label="Reorder NOTE-1"]'),
      "reorder handle",
    );
    act(() => {
      handle.dispatchEvent(dragEvent("dragend", { dataTransfer }));
    });
  },
  budgetRowAt = function budgetRowAt(
    container: LockedHTMLElement,
  ): HTMLTableRowElement {
    const selector = `tbody tr[data-index="${CSS.escape(String(ZEBRA_ROW_INDEX))}"]`;

    return requireElement(
      container.querySelector<HTMLTableRowElement>(selector),
      `row ${ZEBRA_ROW_INDEX}`,
    );
  },
  prepareZebraScroller = async function prepareZebraScroller(
    container: LockedHTMLElement,
  ): Promise<Element> {
    const scroller = scrollerFor(container);
    setScrollMetrics(scroller);
    await flushFrame();
    return scroller;
  },
  expectZebraRowParityAfterScroll =
    async function expectZebraRowParityAfterScroll(
      container: LockedHTMLElement,
      scroller: LockedElement,
    ): Promise<void> {
      const before = budgetRowAt(container).classList.contains(
        "table-row-link--zebra",
      );
      await scrollBy(scroller, 2 * ROW_HEIGHT);

      {
        const after = budgetRowAt(container).classList.contains(
          "table-row-link--zebra",
        );

        expect(after).toBe(before);
        expect(after).toBe(ZEBRA_ROW_INDEX % 2 === 1);
      }
    },
  expectEveryVisibleRowMatchesZebraParity =
    function expectEveryVisibleRowMatchesZebraParity(
      container: LockedHTMLElement,
    ): void {
      for (const row of container.querySelectorAll<HTMLTableRowElement>(
        ":scope tbody tr.table-row-link",
      )) {
        const index = Number(row.dataset.index);

        expect(row.classList.contains("table-row-link--zebra")).toBe(
          index % 2 === 1,
        );
      }
    },
  setLongListScrollMetrics = async function setLongListScrollMetrics(
    scroller: LockedElement,
  ): Promise<void> {
    Object.defineProperties(scroller, {
      clientHeight: {
        configurable: true,
        value: VIEWPORT_HEIGHT,
      },
      scrollHeight: {
        configurable: true,
        value: RENDER_BUDGET_ROWS * ROW_HEIGHT,
      },
    });
    dispatchEvent(new Event("resize"));
    await flushFrame();
  },
  expectShortListHidesScrollbar =
    async function expectShortListHidesScrollbar(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({
        notes: manyNotes(SHORT_TABLE_ROWS),
      });
      const { container, unmount } = renderTable();
      await screen.findByText("NOTE-1");
      setScrollMetrics(scrollerFor(container));
      await flushFrame();

      expect(screen.queryByRole("scrollbar")).not.toBeInTheDocument();

      unmount();
    },
  expectLongListTracksScrollbar =
    async function expectLongListTracksScrollbar(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({
        notes: manyNotes(RENDER_BUDGET_ROWS),
      });
      const long = renderTable();
      await screen.findByText("NOTE-1");
      {
        const scroller = scrollerFor(long.container);
        await setLongListScrollMetrics(scroller);
        {
          const scrollbar = await screen.findByRole("scrollbar", {
            name: "Scroll notes table vertically",
          });

          expect(scrollbar).toHaveAttribute("aria-valuenow", "0");
        }
        await scrollBy(
          scroller,
          RENDER_BUDGET_ROWS * ROW_HEIGHT - VIEWPORT_HEIGHT,
        );
      }
    },
  registerRenderBudgetGroup1 = function registerRenderBudgetGroup1(): void {
    test("committing a filter renders each visible row once", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await setupBudgetTable(
          gradingCompanyBudgetNotes(),
        );
        {
          const user = userEvent.setup();
          await typeCompanyFilter(user);
        }

        await waitFor(() => {
          expect(
            container.querySelector(".table-footer-summary")?.textContent,
          ).toContain("Showing 30 of 60 notes");
        });

        // Every visible row rendered once; a second commit for the same row set
        // Would push the count past the number of rows on screen.
        expectRenderedRowsWithinVisibleCount(container);
      });
    });

    test("panning the columns renders no note rows and no table commit", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        {
          const { panSurface, scroller } = await preparePanScenario();

          expectPanGestureClears(scroller, panSurface);
        }

        expect(noteRowRenderCount()).toBe(0);
        expect(virtualizerStats.renders).toBe(0);
      });
    });

    test("fixed row height keeps the rendered window near 22 rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await setupBudgetTable(
          manyNotes(LARGE_TABLE_ROWS),
        );
        {
          const scroller = scrollerFor(container);

          // Land mid-list so both overscan bands are painted.
          await scrollBy(scroller, SCROLL_START_ROW * ROW_HEIGHT);
        }

        // 14 rows fit the viewport; the overscan is four above and four below.
        expectWindowRowCount(container);
      });
    });

    test("a scroll tick creates only the rows that enter the window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await setupBudgetTable(
          manyNotes(LARGE_TABLE_ROWS),
        );
        await expectScrollAddsOnlyWindowRows(container);
      });
    });

    test("ticking a checkbox renders one row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await setupBudgetTable();
        const user = userEvent.setup();
        resetNoteRowRenders();
        await user.click(
          screen.getByRole("checkbox", { name: "Select NOTE-2" }),
        );

        expect(noteRowRenderCount()).toBeLessThanOrEqual(1);
      });
    });

    test("opening a row's actions menu renders one row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await setupBudgetTable();
        const user = userEvent.setup();
        resetNoteRowRenders();
        await user.click(
          screen.getByRole("button", { name: "Actions for NOTE-1" }),
        );

        await expect(
          screen.findByRole("menu", { name: /NOTE-1/ }),
        ).resolves.toBeInTheDocument();
        expect(noteRowRenderCount()).toBeLessThanOrEqual(1);
      });
    });
  },
  registerRenderBudgetGroup2 = function registerRenderBudgetGroup2(): void {
    test("hovering a thumbnail renders its row only", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await setupBudgetTable(thumbnailBudgetNotes());
        const user = userEvent.setup();
        resetNoteRowRenders();
        await user.hover(screen.getByAltText("NOTE-1 front"));

        await waitFor(() => {
          expect(
            document.querySelector(".table-thumb-preview.is-visible"),
          ).not.toBeNull();
        });

        // The preview is one table-level bubble, so hovering repaints no rows.
        {
          const renderedRowIds = new Set(noteRowRenders.ids);

          expect(renderedRowIds.size).toBeLessThanOrEqual(1);
        }
      });
    });

    test("starting a drag renders the dragged row only", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await setupBudgetTable();
        resetNoteRowRenders();
        dispatchDragStartOnReorderHandle();

        expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
      });
    });

    test("dragging a note repaints only the rows that change", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await setupBudgetTable();
        {
          const targetRow = requireElement(
              container.querySelector<HTMLTableRowElement>(
                ':scope tbody tr[data-index="4"]',
              ),
              "target row",
            ),
            dataTransfer = makeDataTransfer();

          expect(targetRow).not.toBeNull();

          expectDragStartRepaintsOnlyDraggedRow(container, dataTransfer);
          expectDragOverTargetRepaintsTwoRows(
            container,
            targetRow,
            dataTransfer,
          );
          expectDragLeaveForPlaceholderKeepsRow(
            container,
            targetRow,
            dataTransfer,
          );
          cancelActiveDrag(container, targetRow, dataTransfer);
        }

        expect(
          container.querySelectorAll(".table-drop-placeholder-row"),
        ).toHaveLength(0);
      });
    });

    test("zebra parity follows the row's list position while scrolling", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await renderBudgetTable();
        {
          const scroller = await prepareZebraScroller(container);

          await expectZebraRowParityAfterScroll(container, scroller);
        }
        expectEveryVisibleRowMatchesZebraParity(container);
      });
    });

    test("the custom scrollbar hides on a short list and tracks a long one", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await expectShortListHidesScrollbar();
        await expectLongListTracksScrollbar();

        await waitFor(() => {
          expect(screen.getByRole("scrollbar")).toHaveAttribute(
            "aria-valuenow",
            "100",
          );
        });
      });
    });
  };

describe("notes table render budget", () => {
  // The budget from the performance spec, written down so a regression fails
  // Here instead of being felt as a stutter: one cursor move paints at most two
  // Note rows, a filter draft keystroke paints none, and a scroll tick commits
  // The table body exactly once. Break any of these and this block goes red.
  describe("performance guard rail", () => {
    test("a cursor move renders at most two note rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await setupBudgetTable();
        const user = userEvent.setup();
        resetRenderCounters();
        await user.keyboard("{ArrowDown}");

        // Moving the highlight from one note to the next changes the two rows
        // That carry it; every other row keeps its props and does not render.
        expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
        expect(noteRowRenderCount()).toBeGreaterThan(0);
        // Stable row refs mean no detach/attach cycle per commit.
        expect(virtualizerStats.measureElementCalls).toBe(0);
      });
    });

    test("a filter keystroke renders no note row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await setupBudgetTable();
        const user = userEvent.setup();
        await chooseFilterField(user, "Denomination");
        resetNoteRowRenders();
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "NOTE-1",
        );

        // The draft lives in the filter bar, so the table body never sees the
        // Keystroke.
        expect(noteRowRenderCount()).toBe(0);
      });
    });

    test("a find keystroke remounts no rows and commits once per deferred update", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await setupBudgetTable(serializedBudgetNotes());
        const user = userEvent.setup();
        await user.keyboard("{Control>}f{/Control}");
        {
          const input = await findBudgetSearchInput();
          await enterFindQueryAndResetCounters(user, input);
        }

        // Find defers its query like the filter draft: the urgent keystroke
        // Commits without touching the rows, and the deferred match update is
        // The only extra commit. A remount would detach every row.
        expect(virtualizerStats.measureElementCalls).toBe(0);
        expect(virtualizerStats.renders).toBeLessThanOrEqual(
          MAX_DEFERRED_RENDERS,
        );
        // Only visible rows whose marks changed paint again: the `SER-1`
        // Matches on screen, not the whole window.
        expect(noteRowRenderCount()).toBeLessThanOrEqual(MAX_FIND_ROW_RENDERS);
      });
    });

    test("a scroll tick commits the table body once", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { container } = await setupBudgetTable();
        {
          const scroller = scrollerFor(container);
          resetScrollRenderCounters();
          await scrollBy(scroller, 2 * ROW_HEIGHT);
        }

        // Two rows scrolled out at the top, two entered at the bottom; the rows
        // That stayed in the window did not re-render.
        expect(noteRowRenderCount()).toBeLessThanOrEqual(2);
        expect(noteRowRenderCount()).toBeGreaterThan(0);
        // One table commit per wheel tick: the custom scrollbar keeps its metrics
        // To itself.
        expect(virtualizerStats.renders).toBe(1);
      });
    });
  });

  registerRenderBudgetGroup1();
  registerRenderBudgetGroup2();
});
