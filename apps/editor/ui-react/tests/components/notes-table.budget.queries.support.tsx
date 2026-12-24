import { act, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import budgetSupport from "./notes-table.budget.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

interface ReadonlyAddedNodes {
  readonly [Symbol.iterator]: () => Iterator<Node>;
}

interface ReadonlyMutationRecord {
  readonly addedNodes: ReadonlyAddedNodes;
}

const {
    MAX_WINDOW_ROWS,
    MIN_VISIBLE_ROWS,
    PAN_MOVE_X,
    PAN_POINTER_ID,
    PAN_POINTER_Y,
    PAN_SCROLL_LEFT,
    PAN_START_X,
    RENDER_BUDGET_ROWS,
    ROW_HEIGHT,
    armHorizontalOverflow,
    chooseFilterField,
    flushFrame,
    manyNotes,
    noteRowRenderCount,
    pointerEvent,
    renderBudgetTable,
    requireElement,
    resetBudgetRenderCounters,
    resetNoteRowRenders,
    resetScrollRenderCounters,
    scrollBy,
    scrollerFor,
    setScrollMetrics,
    virtualizerStats,
  } = budgetSupport,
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
  findAddedTableRows = function findAddedTableRows(
    records: readonly ReadonlyMutationRecord[],
  ): HTMLElement[] {
    const rows: HTMLElement[] = [];
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof HTMLElement && node.matches("tr.table-row-link")) {
          rows.push(node);
        }
      }
    }
    return rows;
  },
  observeAddedTableRows = function observeAddedTableRows(
    container: LockedHTMLElement,
  ): { addedRows: HTMLElement[]; observer: MutationObserver } {
    const addedRows: HTMLElement[] = [],
      observer = new MutationObserver(
        (records: readonly ReadonlyMutationRecord[]) => {
          const rows = findAddedTableRows(records);
          addedRows.push(...rows);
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
  budgetQueriesSupport = {
    beginPanAndResetCounters,
    dragPanBackToStart,
    enterFindQueryAndResetCounters,
    expectPanCleared,
    expectPanGestureClears,
    expectPanStarted,
    expectPanningStopped,
    expectRenderedRowsWithinVisibleCount,
    expectScrollAddsOnlyWindowRows,
    expectWindowRowCount,
    findBudgetSearchInput,
    gradingCompanyBudgetNotes,
    observeAddedTableRows,
    panEvent,
    preparePanScenario,
    releasePan,
    serializedBudgetNotes,
    typeCompanyFilter,
  };

export default budgetQueriesSupport;
