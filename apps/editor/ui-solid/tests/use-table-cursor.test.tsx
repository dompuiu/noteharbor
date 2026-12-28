/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Cursor hook tests wire a real DOM scroller/rows and assert focus and scroll effects. */
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import fixturesModule from "./support/fixtures";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useTableCursor from "../src/lib/use-table-cursor";
import virtualizerSupport from "./support/solid-virtualizer";

vi.mock("../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./support/solid-virtualizer");
  return { default: virtualizerModule.default };
});

type Cursor = ReturnType<typeof useTableCursor>;

const DEFAULT_ROW_COUNT = 3,
  DEFAULT_ROW_HEIGHT = 45,
  EXPECTED_SCROLL_TOP_BELOW_FRAME = 150,
  EXPECTED_SCROLL_TOP_PINNED = 125,
  EXPECTED_TOTAL_SIZE = DEFAULT_ROW_HEIGHT * DEFAULT_ROW_COUNT,
  LARGE_FOCUS_OFFSET = 5,
  MISSING_NOTE_ID = 99,
  THIRD_NOTE_ID = 3,
  UNKNOWN_NOTE_ID = 999,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  { calls } = virtualizerSupport,
  { makeNote } = fixturesModule,
  absentNoteId = function absentNoteId(): number | undefined {
    const noteIds = new Map<number, number>();
    return noteIds.get(0);
  },
  activeOf = function activeOf(cursor: Cursor): number | undefined {
    flushStagedWrites();
    return cursor.activeNoteId();
  },
  missingElement = function missingElement(): null {
    const found = document.querySelector(".table-cursor-missing-element");
    if (found instanceof Element) {
      throw new TypeError("Expected missing selector to match no element");
    }
    return found;
  },
  requireCursor = function requireCursor(cursor: Cursor | undefined): Cursor {
    if (cursor === undefined) {
      throw new TypeError("Table cursor hook did not initialize");
    }
    return cursor;
  },
  nextActiveForTwo = function nextActiveForTwo(
    current: number | undefined,
  ): number | undefined {
    if (current === 2) {
      return THIRD_NOTE_ID;
    }
    return 1;
  },
  notes = [
    makeNote({ display_order: 1, id: 1 }),
    makeNote({ display_order: 2, id: 2 }),
    makeNote({ display_order: 3, id: 3 }),
  ],
  makeScroller = function makeScroller(): {
    readonly scroller: HTMLDivElement;
    readonly header: HTMLTableSectionElement;
    readonly setBox: (top: number, bottom: number) => void;
  } {
    const scroller = document.createElement("div"),
      header = document.createElement("thead"),
      state = { bottom: 20, top: 0 };
    vi.spyOn(scroller, "querySelector").mockImplementation((selector) => {
      if (selector === "thead") {
        return header;
      }
      return missingElement();
    });
    vi.spyOn(header, "getBoundingClientRect").mockReturnValue({
      bottom: state.bottom,
      height: 20,
      left: 0,
      right: 300,
      toJSON: () => ({}),
      top: 0,
      width: 300,
      x: 0,
      y: 0,
    });
    vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue({
      bottom: 500,
      height: 500,
      left: 0,
      right: 300,
      toJSON: () => ({}),
      top: 0,
      width: 300,
      x: 0,
      y: 0,
    });
    Object.defineProperty(scroller, "clientHeight", {
      configurable: true,
      value: 500,
    });
    document.body.append(scroller);
    return {
      header,
      scroller,
      setBox: function setBox(top: number, bottom: number): void {
        state.top = top;
        state.bottom = bottom;
      },
    };
  },
  makeCursorOptions = function makeCursorOptions(
    rows: () => readonly ReturnType<typeof makeNote>[],
    indexRows?: () => readonly ReturnType<typeof makeNote>[],
  ): Parameters<typeof useTableCursor>[0] {
    if (indexRows === undefined) {
      return { rows };
    }
    return { indexRows, rows };
  },
  createHarness = function createHarness(
    indexRows?: () => readonly ReturnType<typeof makeNote>[],
  ): {
    readonly cursor: Cursor;
    readonly setRows: ReturnType<
      typeof createSignal<readonly ReturnType<typeof makeNote>[]>
    >[1];
  } {
    const [rows, setRows] =
        createSignal<readonly ReturnType<typeof makeNote>[]>(notes),
      state: { cursor: Cursor | undefined } = { cursor: undefined },
      Harness = function Harness(): JSX.Element {
        state.cursor = useTableCursor(makeCursorOptions(rows, indexRows));
        return <div>cursor</div>;
      };
    render(() => <Harness />);
    return { cursor: requireCursor(state.cursor), setRows };
  },
  makeRowElement = function makeRowElement(options: {
    readonly bottom: number;
    readonly top: number;
    readonly withFocusable?: boolean;
  }): HTMLTableRowElement {
    const row = document.createElement("tr");
    if (options.withFocusable === true) {
      const button = document.createElement("button");
      button.textContent = "action";
      row.append(button);
    }
    vi.spyOn(row, "getBoundingClientRect").mockReturnValue({
      bottom: options.bottom,
      height: options.bottom - options.top,
      left: 0,
      right: 300,
      toJSON: () => ({}),
      top: options.top,
      width: 300,
      x: 0,
      y: options.top,
    });
    document.body.append(row);
    return row;
  },
  runStateAndFocusTest = async function runStateAndFocusTest(): Promise<void> {
    calls.scrollToIndex.mockClear();
    const { cursor, setRows } = createHarness(),
      { scroller } = makeScroller(),
      detachedRow = document.createElement("tr"),
      span = document.createElement("span"),
      row1 = makeRowElement({ bottom: 65, top: 20 }),
      row2 = makeRowElement({ bottom: 110, top: 65 }),
      row3 = makeRowElement({
        bottom: 155,
        top: 110,
        withFocusable: true,
      }),
      rowAgain = makeRowElement({ bottom: 110, top: 65 }),
      after = vi.fn<() => void>();

    expect(activeOf(cursor)).toBeUndefined();

    cursor.markActiveNote(2);

    expect(activeOf(cursor)).toBe(2);

    cursor.setActiveNoteId(nextActiveForTwo);

    expect(activeOf(cursor)).toBe(THIRD_NOTE_ID);

    cursor.setActiveNoteId(absentNoteId());

    expect(activeOf(cursor)).toBeUndefined();

    cursor.clearRowCursor();
    cursor.cancelPendingFocus();

    expect(cursor.virtualRows()).toHaveLength(DEFAULT_ROW_COUNT);
    expect(cursor.topSpacerHeight()).toBe(0);
    expect(cursor.bottomSpacerHeight()).toBe(0);
    expect(cursor.rowVirtualizer.options.count).toBe(DEFAULT_ROW_COUNT);
    expect(cursor.rowVirtualizer.options.estimateSize(0)).toBe(
      DEFAULT_ROW_HEIGHT,
    );
    expect(cursor.rowVirtualizer.getTotalSize()).toBe(EXPECTED_TOTAL_SIZE);
    expect(cursor.rowVirtualizer.getVirtualItems()[0]?.index).toBe(0);

    cursor.scrollRef.current = scroller;

    expect(cursor.rowVirtualizer.options.getScrollElement()).toBe(scroller);

    cursor.scrollRef.current = missingElement();

    expect(cursor.rowVirtualizer.options.getScrollElement()).toBeNull();

    cursor.ensureRowVisible(detachedRow);
    cursor.pinRowToTop(detachedRow);
    cursor.focusRowByNoteId(UNKNOWN_NOTE_ID);
    cursor.scrollRef.current = span;

    expect(() => cursor.rowVirtualizer.options.getScrollElement()).toThrow(
      TypeError,
    );

    cursor.scrollRef.current = scroller;
    cursor.registerRowElement(1, row1);
    cursor.registerRowElement(2, row2);
    cursor.registerRowElement(THIRD_NOTE_ID, row3);

    expect(cursor.rowElementMapRef.current.size).toBe(DEFAULT_ROW_COUNT);

    cursor.registerRowElement(MISSING_NOTE_ID, missingElement());
    cursor.registerRowElement(1, row1);
    cursor.focusRowByNoteId(1, { after, selector: "button" });

    expect(after).toHaveBeenCalledTimes(1);
    expect(activeOf(cursor)).toBe(1);

    cursor.focusRowByNoteId(THIRD_NOTE_ID, { selector: "button" });

    expect(activeOf(cursor)).toBe(THIRD_NOTE_ID);

    // Unexpected selector falls back to the row itself.
    cursor.focusRowByNoteId(1, { selector: "input" });

    expect(activeOf(cursor)).toBe(1);

    cursor.focusRowByNoteId(absentNoteId());
    cursor.requestFocus(2);

    expect(activeOf(cursor)).toBe(2);

    // Queue focus for an unregistered row, then register it.
    cursor.registerRowElement(2, missingElement());
    calls.scrollToIndex.mockClear();
    cursor.focusRowByNoteId(2, { after });

    expect(calls.scrollToIndex).toHaveBeenCalledWith(1, { align: "auto" });

    cursor.registerRowElement(2, rowAgain);

    expect(activeOf(cursor)).toBe(2);
    expect(after).toHaveBeenCalledTimes(2);

    cursor.setActiveNoteId(THIRD_NOTE_ID);
    document.body.focus();
    cursor.registerRowElement(THIRD_NOTE_ID, row3);
    cursor.registerRowElement(THIRD_NOTE_ID, missingElement());
    setRows([]);
    await resolveStagedWrites();

    expect(cursor.virtualRows()).toStrictEqual([]);
    expect(cursor.topSpacerHeight()).toBe(0);
    expect(cursor.bottomSpacerHeight()).toBe(0);

    cursor.focusFirstRow();
    cursor.focusLastRow();

    expect(cursor.moveRowFocus(1)).toBeUndefined();
    expect(cursor.pageRows(1)).toBeUndefined();

    cursor.revealRow(1);
  },
  runScrollingAndNavigationTest =
    function runScrollingAndNavigationTest(): void {
      calls.scrollToIndex.mockClear();
      const { cursor } = createHarness(),
        { scroller } = makeScroller(),
        row1 = makeRowElement({ bottom: 65, top: 20 }),
        row2 = makeRowElement({ bottom: 110, top: 65 }),
        row3 = makeRowElement({ bottom: 155, top: 110 }),
        rowAbove = makeRowElement({ bottom: 10, top: -30 }),
        rowBelow = makeRowElement({ bottom: 600, top: 560 }),
        beforeFirst = vi.fn<() => void>(),
        afterFocus = vi.fn<(noteId: number) => void>();
      cursor.scrollRef.current = scroller;
      cursor.registerRowElement(1, row1);
      cursor.registerRowElement(2, row2);
      cursor.registerRowElement(THIRD_NOTE_ID, row3);
      // Reveal existing rows: no scroll, above header, below frame, inside.
      scroller.scrollTop = 0;
      cursor.revealRow(1);

      expect(scroller.scrollTop).toBe(0);

      cursor.registerRowElement(1, rowAbove);
      scroller.scrollTop = 50;
      cursor.revealRow(1);

      expect(scroller.scrollTop).toBe(0);

      cursor.registerRowElement(1, rowBelow);
      scroller.scrollTop = 50;
      cursor.revealRow(1);

      expect(scroller.scrollTop).toBe(EXPECTED_SCROLL_TOP_BELOW_FRAME);

      cursor.registerRowElement(1, row1);
      scroller.scrollTop = 80;
      cursor.pinRowToTop(row2);

      expect(scroller.scrollTop).toBe(EXPECTED_SCROLL_TOP_PINNED);

      cursor.ensureRowVisible(row1);

      expect(scroller.scrollTop).toBe(EXPECTED_SCROLL_TOP_PINNED);

      // Reveal an unregistered row scrolls to center.
      cursor.registerRowElement(THIRD_NOTE_ID, missingElement());
      calls.scrollToIndex.mockClear();
      cursor.revealRow(THIRD_NOTE_ID);

      expect(calls.scrollToIndex).toHaveBeenCalledWith(2, { align: "center" });

      cursor.revealRow(MISSING_NOTE_ID);
      cursor.registerRowElement(THIRD_NOTE_ID, row3);
      // Focus navigation: no active row moves to first row.
      cursor.clearRowCursor();

      expect(cursor.moveRowFocus(-1)).toBe(1);
      expect(activeOf(cursor)).toBe(1);

      cursor.clearRowCursor();

      expect(cursor.moveRowFocus(1)).toBe(1);
      // Existing active row 1 with offset 1 moves to row 2 and activates.
      expect(cursor.moveRowFocus(1)).toBe(2);

      // Offset -1 from first active row at row element leaves to filters.
      row1.tabIndex = 0;
      document.body.append(row1);
      cursor.focusRowByNoteId(1);

      expect(
        cursor.moveRowFocus(-1, {
          onAfterFocus: afterFocus,
          onBeforeFirst: beforeFirst,
        }),
      ).toBeUndefined();
      expect(beforeFirst).toHaveBeenCalledTimes(1);

      // Moving down from row 3 clamps to last row.
      cursor.focusRowByNoteId(THIRD_NOTE_ID);

      expect(cursor.moveRowFocus(1, { onAfterFocus: afterFocus })).toBe(
        THIRD_NOTE_ID,
      );
      expect(afterFocus).toHaveBeenCalledWith(THIRD_NOTE_ID);

      // Edge clamping up/down.
      cursor.focusRowByNoteId(1);

      expect(cursor.moveRowFocus(LARGE_FOCUS_OFFSET)).toBe(THIRD_NOTE_ID);

      cursor.focusRowByNoteId(THIRD_NOTE_ID);

      expect(cursor.moveRowFocus(-LARGE_FOCUS_OFFSET)).toBe(1);

      // Page navigation uses viewport size and pin-to-top.
      cursor.focusRowByNoteId(1);
      calls.scrollToIndex.mockClear();

      expect(cursor.pageRows(1, { onAfterFocus: afterFocus })).toBe(
        THIRD_NOTE_ID,
      );
      expect(scroller.scrollTop).toBeGreaterThan(0);
      expect(cursor.pageRows(-1)).toBe(1);

      cursor.clearRowCursor();

      expect(cursor.pageRows(1)).toBe(THIRD_NOTE_ID);

      cursor.registerRowElement(THIRD_NOTE_ID, missingElement());
      cursor.focusRowByNoteId(1);
      calls.scrollToIndex.mockClear();

      expect(cursor.pageRows(1)).toBe(THIRD_NOTE_ID);
      expect(calls.scrollToIndex).toHaveBeenCalledWith(2, {
        align: "start",
      });

      cursor.registerRowElement(THIRD_NOTE_ID, row3);
      cursor.scrollRef.current = missingElement();

      expect(cursor.pageRows(1)).toBeUndefined();

      cursor.scrollRef.current = scroller;
      // Cursor active id same as focused row and active element is body.
      cursor.clearRowCursor();
      cursor.focusRowByNoteId(2);
      cursor.setActiveNoteId(2);
    };

describe("table cursor hook", () => {
  test("manages active id, virtual rows, element registration and queued focus", async () => {
    expect.hasAssertions();

    await runStateAndFocusTest();
  });

  test("scrolls rows into view and navigates with keyboard offsets and pages", () => {
    expect.hasAssertions();

    runScrollingAndNavigationTest();
  });

  test("uses index rows for navigation when provided", () => {
    expect.hasAssertions();

    const { cursor } = createHarness(() => notes);

    cursor.focusLastRow();
    flushStagedWrites();

    expect(activeOf(cursor)).toBe(THIRD_NOTE_ID);
  });
});
