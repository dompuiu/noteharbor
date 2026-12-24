import { act, screen } from "@testing-library/react";
import { expect, vi } from "vitest";
import budgetSupport from "./notes-table.budget.support";

const {
    DROP_TARGET_ROW_ID,
    RENDER_BUDGET_ROWS,
    ROW_HEIGHT,
    SHORT_TABLE_ROWS,
    VIEWPORT_HEIGHT,
    ZEBRA_ROW_INDEX,
    dragEvent,
    flushFrame,
    getNotes,
    makeDataTransfer,
    makeImage,
    manyNotes,
    noteRowRenderCount,
    noteRowRenders,
    renderTable,
    requireElement,
    resetNoteRowRenders,
    resetScrollRenderCounters,
    scrollBy,
    scrollerFor,
    setScrollMetrics,
    virtualizerStats,
  } = budgetSupport,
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
  dispatchDragLeaveForPlaceholder = function dispatchDragLeaveForPlaceholder(
    container: LockedHTMLElement,
    targetRow: LockedHTMLElement,
    dataTransfer: ReturnType<typeof makeDataTransfer>,
  ): void {
    act(() => {
      targetRow.dispatchEvent(
        dragEvent("dragleave", {
          clientY: 400,
          dataTransfer,
          relatedTarget: container.querySelector(".table-drop-placeholder-row"),
        }),
      );
    });
  },
  expectDragLeaveForPlaceholderKeepsRow =
    function expectDragLeaveForPlaceholderKeepsRow(
      container: LockedHTMLElement,
      targetRow: LockedHTMLElement,
      dataTransfer: ReturnType<typeof makeDataTransfer>,
    ): void {
      resetNoteRowRenders();
      dispatchDragLeaveForPlaceholder(container, targetRow, dataTransfer);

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
  expectScrollbarValue = async function expectScrollbarValue(
    value: string,
  ): Promise<void> {
    const scrollbar = await screen.findByRole("scrollbar", {
      name: "Scroll notes table vertically",
    });

    expect(scrollbar).toHaveAttribute("aria-valuenow", value);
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

        await expectScrollbarValue("0");
        await scrollBy(
          scroller,
          RENDER_BUDGET_ROWS * ROW_HEIGHT - VIEWPORT_HEIGHT,
        );
      }
    },
  budgetDragScrollSupport = {
    budgetRowAt,
    cancelActiveDrag,
    dispatchDragStartOnReorderHandle,
    expectDragLeaveForPlaceholderKeepsRow,
    expectDragOverTargetRepaintsTwoRows,
    expectDragStartRepaintsOnlyDraggedRow,
    expectEveryVisibleRowMatchesZebraParity,
    expectLongListTracksScrollbar,
    expectShortListHidesScrollbar,
    expectZebraRowParityAfterScroll,
    prepareZebraScroller,
    setLongListScrollMetrics,
    thumbnailBudgetNotes,
  };

export default budgetDragScrollSupport;
