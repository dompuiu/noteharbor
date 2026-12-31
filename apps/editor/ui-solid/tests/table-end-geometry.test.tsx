/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/no-deprecated, typescript/no-unnecessary-type-assertion, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn/no-useless-spread, unicorn/no-useless-undefined, unicorn/prefer-number-coercion, unicorn-js/consistent-arrow-return-style, unicorn-js/require-css-escape, vitest/max-expects -- Geometry regression test models the table's row heights, sticky header and scroll clamp with the real virtualizer. */
import { describe, expect, test, vi } from "vitest";
import { createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import TableSurface from "../src/components/table-surface";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import noteRowModelModule from "../src/lib/note-row-model";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";
import tableColumnsModule from "../src/lib/table-columns";
import useTableCursor from "../src/lib/use-table-cursor";

type Cursor = ReturnType<typeof useTableCursor>;

interface Geometry {
  readonly maxScroll: () => number;
  readonly notify: () => void;
  readonly rowRect: (row: Element) => DOMRect;
  readonly scroller: HTMLDivElement;
  readonly scrollTop: () => number;
}

const { buildNoteRowModel } = noteRowModelModule,
  { tableColumns } = tableColumnsModule,
  { makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  HEADER_HEIGHT = 40,
  ROW_HEIGHT = 45,
  VIEWPORT_HEIGHT = 400,
  ROW_COUNT = 60,
  LAST_INDEX = ROW_COUNT - 1,
  LAST_NOTE_ID = ROW_COUNT,
  noop = function noop(): void {
    return;
  },
  notes = Array.from({ length: ROW_COUNT }, (_, index) =>
    makeNote({
      denomination: `NOTE-${String(index + 1)}`,
      display_order: index + 1,
      id: index + 1,
    }),
  ),
  models = new Map(
    notes.map((note) => [
      note.id,
      buildNoteRowModel({
        columnWidths: { tags: 200 },
        columns: tableColumns,
        firstPinnedEndColumnKey: "actions",
        lastStickyColumnKey: "catalog_number",
        marks: {},
        note,
        stickyLeftByColumn: { catalog_number: 0 },
        stickyRightByColumn: { actions: 0 },
      }),
    ]),
  ),
  zeroRect = function zeroRect(): DOMRect {
    return {
      bottom: 0,
      height: 0,
      left: 0,
      right: 0,
      top: 0,
      width: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect;
  },
  rowHeightIn = function rowHeightIn(row: Element): number {
    if (!(row instanceof HTMLTableRowElement)) {
      return 0;
    }
    if (row.classList.contains("table-spacer-row")) {
      const cell = row.querySelector("td");
      return Number.parseFloat(cell?.style.height ?? "0");
    }
    if (row.classList.contains("table-row-link")) {
      return ROW_HEIGHT;
    }
    return 0;
  },
  installGeometry = function installGeometry(
    scroller: HTMLDivElement,
  ): Geometry {
    let scrollTop = 0;
    const tbodyHeight = function tbodyHeight(): number {
        const tbody = scroller.querySelector("tbody");
        if (tbody === null) {
          return 0;
        }
        let total = 0;
        for (const row of [...tbody.children]) {
          total += rowHeightIn(row);
        }
        return total;
      },
      scrollHeight = function scrollHeight(): number {
        return HEADER_HEIGHT + tbodyHeight();
      },
      maxScroll = function maxScroll(): number {
        return Math.max(0, scrollHeight() - VIEWPORT_HEIGHT);
      },
      rowRect = function rowRect(row: Element): DOMRect {
        if (!row.isConnected) {
          // A detached ref target has no layout box, matching browser reads.
          return zeroRect();
        }
        const tbody = scroller.querySelector("tbody");
        let top = HEADER_HEIGHT;
        for (const sibling of [...(tbody?.children ?? [])]) {
          if (sibling === row) {
            break;
          }
          top += rowHeightIn(sibling);
        }
        const viewportTop = top - scrollTop;
        return {
          bottom: viewportTop + ROW_HEIGHT,
          height: ROW_HEIGHT,
          left: 0,
          right: 1000,
          top: viewportTop,
          width: 1000,
          x: 0,
          y: viewportTop,
          toJSON: () => ({}),
        } as DOMRect;
      },
      header = document.createElement("thead"),
      originalQuery = scroller.querySelector.bind(scroller);
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: VIEWPORT_HEIGHT },
      offsetHeight: { configurable: true, value: VIEWPORT_HEIGHT },
      offsetWidth: { configurable: true, value: 1000 },
      scrollHeight: { configurable: true, get: scrollHeight },
      scrollTop: {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = Math.min(Math.max(0, value), maxScroll());
        },
      },
    });
    scroller.scrollTo = ((options?: ScrollToOptions | number): void => {
      if (typeof options === "number") {
        scroller.scrollTop = options;
        return;
      }
      if (options?.top !== undefined) {
        scroller.scrollTop = options.top;
      }
    }) as typeof scroller.scrollTo;
    scroller.getBoundingClientRect = (): DOMRect =>
      ({
        bottom: VIEWPORT_HEIGHT,
        height: VIEWPORT_HEIGHT,
        left: 0,
        right: 1000,
        top: 0,
        width: 1000,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    header.getBoundingClientRect = (): DOMRect =>
      ({
        bottom: HEADER_HEIGHT,
        height: HEADER_HEIGHT,
        left: 0,
        right: 1000,
        top: 0,
        width: 1000,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    scroller.querySelector = ((selector: string): Element | null => {
      if (selector === "thead") {
        return header;
      }
      return originalQuery(selector);
    }) as typeof scroller.querySelector;
    return {
      maxScroll,
      notify: (): void => {
        for (const observer of fakeResizeObserver.instances) {
          if (observer.observed.includes(scroller)) {
            observer.notifyEntries([
              {
                borderBoxSize: [
                  { blockSize: VIEWPORT_HEIGHT, inlineSize: 1000 },
                ],
                contentRect: { height: VIEWPORT_HEIGHT, width: 1000 },
                target: scroller,
              } as never,
            ]);
          }
        }
      },
      rowRect,
      scroller,
      scrollTop: () => scrollTop,
    };
  },
  settle = async function settle(): Promise<void> {
    flushStagedWrites();
    await resolveStagedWrites();
    await Promise.resolve();
    flushStagedWrites();
    await resolveStagedWrites();
  },
  mountTable = async function mountTable(): Promise<{
    readonly cursor: Cursor;
    readonly geometry: Geometry;
  }> {
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    fakeResizeObserver.instances.length = 0;
    const rowElements = new Map<number, HTMLTableRowElement>(),
      state: {
        cursor?: Cursor;
        rowRectFor: (row: Element) => DOMRect;
      } = { rowRectFor: zeroRect },
      handlers: TableViewTypes.RowHandlers = {
        onActionsRef: noop,
        onApplyTagFilter: noop,
        onCopyNote: noop,
        onDeleteNote: noop,
        onEditNote: noop,
        onInsertNoteAfter: noop,
        onMoveNote: noop,
        onOpenNote: noop,
        onReorderNote: noop,
        onRowBlur: noop,
        onRowClick: noop,
        onRowElement: (noteId, element): void => {
          if (element === null) {
            rowElements.delete(noteId);
          } else {
            const row = element as unknown as HTMLTableRowElement;
            rowElements.set(noteId, row);
            Object.defineProperty(row, "getBoundingClientRect", {
              configurable: true,
              value: (): DOMRect => state.rowRectFor(row),
            });
          }
          state.cursor?.registerRowElement(noteId, element);
        },
        onRowElementRelease: (noteId, element): void => {
          if (rowElements.get(noteId) === element) {
            rowElements.delete(noteId);
          }
          state.cursor?.registerRowElement(noteId);
        },
        onRowFocus: noop,
        onRowKeyDown: noop,
        onRowMouseDown: noop,
        onRowMouseUp: noop,
        onThumbElement: noop,
        onThumbElementRelease: noop,
        onThumbEnter: noop,
        onThumbLeave: noop,
        onToggleSelection: noop,
      },
      scrollHandlers = {
        onClickCapture: noop,
        onLostPointerCapture: noop,
        onMouseDown: noop,
        onPointerCancel: noop,
        onPointerDown: noop,
        onPointerMove: noop,
        onPointerUp: noop,
      },
      Probe = function Probe(): JSX.Element {
        const cursor = useTableCursor({ rows: () => notes }),
          visibleRows = createMemo(() => cursor.virtualRows());
        state.cursor = cursor;
        return (
          <TableSurface
            activeNoteId={cursor.activeNoteId()}
            allVisibleSelected={false}
            ariaBusy={false}
            ariaLabel="Test table"
            bottomSpacerHeight={cursor.bottomSpacerHeight()}
            canMove={false}
            canReorder={false}
            columnWidths={{ tags: 200 }}
            columns={tableColumns}
            dragStateRef={{
              current: { draggedNoteId: undefined, dropTarget: undefined },
            }}
            emptyContent={<span>empty</span>}
            emptyView={false}
            findCurrentNoteId={undefined}
            findMarksByNoteId={{ get: () => undefined }}
            gutterWidth={14}
            handlers={handlers}
            loading={false}
            notes={notes}
            onFirstRow={noop}
            onLastRow={noop}
            onPage={noop}
            onReorder={noop}
            onScroll={noop}
            onVisibleChange={noop}
            reorderRail={false}
            rowCount={notes.length}
            rowElementFor={(noteId) => rowElements.get(noteId)}
            rowHeight={ROW_HEIGHT}
            rowModelsByNoteId={{ get: (noteId) => models.get(noteId) }}
            scrollHandlers={scrollHandlers}
            scrollRef={cursor.scrollRef}
            selectedIdSet={new Set<number>()}
            showGutter={false}
            sortDirection="asc"
            sortKey={undefined}
            tableCellAttributes={() => ({ elementClass: "cell", style: {} })}
            toggleAllVisible={noop}
            toggleSort={noop}
            topSpacerHeight={cursor.topSpacerHeight()}
            totalColumnCount={tableColumns.length}
            virtualRows={visibleRows()}
          />
        );
      };
    renderInRouter(() => <Probe />);
    await settle();
    const scroller = document.querySelector(".table-scroll-x");
    if (!(scroller instanceof HTMLDivElement)) {
      throw new TypeError("Expected a mounted table scroller");
    }
    const geometry = installGeometry(scroller);
    state.rowRectFor = geometry.rowRect;
    for (const row of rowElements.values()) {
      Object.defineProperty(row, "getBoundingClientRect", {
        configurable: true,
        value: (): DOMRect => geometry.rowRect(row),
      });
    }
    geometry.notify();
    await settle();
    if (state.cursor === undefined) {
      throw new TypeError("Expected the cursor to initialize");
    }
    return { cursor: state.cursor, geometry };
  };

describe("table end focus geometry", () => {
  test("one End focus reveals and focuses the last row without a trailing gap", async () => {
    expect.hasAssertions();

    const { cursor, geometry } = await mountTable();

    cursor.focusLastRow();
    await settle();
    geometry.scroller.dispatchEvent(new Event("scroll"));
    await settle();

    const lastRow = document.querySelector<HTMLTableRowElement>(
        `tbody tr[data-index="${String(LAST_INDEX)}"]`,
      ),
      lastBox = lastRow?.getBoundingClientRect(),
      frame = geometry.scroller.getBoundingClientRect();

    expect(lastRow).not.toBeNull();
    expect(cursor.activeNoteId()).toBe(LAST_NOTE_ID);
    expect(cursor.focusedRowIdRef.current).toBe(LAST_NOTE_ID);
    expect(document.activeElement).toBe(lastRow);
    expect(geometry.scrollTop()).toBe(geometry.maxScroll());
    expect(lastBox?.bottom).toBe(frame.bottom);
    expect(lastBox?.top).toBeGreaterThanOrEqual(HEADER_HEIGHT);
    expect(
      [...document.querySelectorAll<HTMLElement>(".table-spacer-row td")].every(
        (cell) => cell.style.height !== "0px",
      ),
    ).toBe(true);
  });
});
