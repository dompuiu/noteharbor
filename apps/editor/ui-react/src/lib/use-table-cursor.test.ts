import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

var { makeNote } = fixturesModule;

const ROW_HEIGHT = 45,
  THIRD_NOTE_ID = 3,
  VIEWPORT_HEIGHT = 200,
  PAGE_DOWN_TARGET_ROW = 4,
  PAGE_DOWN_TARGET_ID = PAGE_DOWN_TARGET_ROW + 1,
  REVEALED_ROW_INDEX = 7,
  REVEALED_ROW_ID = REVEALED_ROW_INDEX + 1,
  virtualizerCalls = { scrollToIndex: vi.fn() },
  note = function note(id: number): Note {
    return makeNote({ id });
  },
  rowElement = function rowElement(): HTMLTableRowElement {
    const row = document.createElement("tr");

    row.tabIndex = -1;
    document.body.append(row);
    return row;
  };

vi.mock("./use-virtualizer", () => ({
  default: ({ count }: { count: number }) => ({
    getTotalSize: () => count * ROW_HEIGHT,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        end: (index + 1) * ROW_HEIGHT,
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
      })),
    measureElement: () => {},
    scrollToIndex: (...args: unknown[]) => {
      virtualizerCalls.scrollToIndex(...args);
    },
    scrollToOffset: () => {},
  }),
}));

import type { Note } from "../types/domain";
import fixturesModule from "../test/fixtures";
import useTableCursor from "./use-table-cursor";

interface CursorHarness {
  current: ReturnType<typeof useTableCursor>;
}

let renderCursor = function renderCursor(rows: Note[]): CursorHarness {
    return renderHook(() => useTableCursor({ rows })).result;
  },
  setupCursorWithRows = function setupCursorWithRows(
    rows: Note[],
  ): CursorHarness {
    const cursor = renderCursor(rows),
      elements = rows.map(() => rowElement());

    for (const [index, row] of rows.entries()) {
      act(() => cursor.current.registerRowElement(row.id, elements[index]));
    }

    return cursor;
  },
  requestRowFocus = function requestRowFocus(
    cursor: CursorHarness,
    noteId: number,
    options?: Parameters<CursorHarness["current"]["requestFocus"]>[1],
  ): void {
    act(() => cursor.current.requestFocus(noteId, options));
  },
  moveRowFocusBy = function moveRowFocusBy(
    cursor: CursorHarness,
    offset: number,
    options?: Parameters<CursorHarness["current"]["moveRowFocus"]>[1],
  ): number | undefined {
    let targetId;
    act(() => {
      targetId = cursor.current.moveRowFocus(offset, options);
    });
    return targetId;
  };

describe("useTableCursor", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    virtualizerCalls.scrollToIndex.mockClear();
  });

  test("focuses a mounted row and paints the cursor", () => {
    expect.hasAssertions();

    const rows = [note(1), note(2)],
      { result } = renderHook(() => useTableCursor({ rows })),
      row = rowElement();

    act(() => result.current.registerRowElement(1, row));
    act(() => result.current.requestFocus(1));

    expect(document.activeElement).toBe(row);
    expect(result.current.activeNoteId).toBe(1);
    expect(result.current.focusedRowIdRef.current).toBe(1);
  });

  test("queues focus for a row that has not mounted yet", () => {
    expect.hasAssertions();

    const rows = [note(1), note(2)],
      after = vi.fn(),
      { result } = renderHook(() => useTableCursor({ rows }));

    act(() => result.current.requestFocus(2, { after }));

    expect(result.current.activeNoteId).toBe(2);
    expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(1, {
      align: "auto",
    });

    {
      const row = rowElement();

      act(() => result.current.registerRowElement(2, row));

      expect(document.activeElement).toBe(row);
    }

    expect(after).toHaveBeenCalledTimes(1);
  });

  test("moves the cursor and hands off before the first row", () => {
    expect.hasAssertions();

    const rows = [note(1), note(2), note(THIRD_NOTE_ID)],
      cursor = setupCursorWithRows(rows),
      onBeforeFirst = vi.fn();

    requestRowFocus(cursor, 1);

    expect(moveRowFocusBy(cursor, 1)).toBe(2);
    expect(cursor.current.activeNoteId).toBe(2);

    requestRowFocus(cursor, 1);

    expect(moveRowFocusBy(cursor, -1, { onBeforeFirst })).toBeUndefined();
    expect(onBeforeFirst).toHaveBeenCalledTimes(1);
    expect(cursor.current.activeNoteId).toBeUndefined();
  });

  test("pages from the focused row and pins the target to the top", () => {
    expect.hasAssertions();

    const rows = Array.from({ length: 10 }, (_, index) => note(index + 1)),
      { result } = renderHook(() => useTableCursor({ rows })),
      scroller = document.createElement("div");

    Object.defineProperty(scroller, "clientHeight", {
      value: VIEWPORT_HEIGHT,
    });
    result.current.scrollRef.current = scroller;

    act(() => result.current.requestFocus(1));

    let targetId;

    act(() => {
      targetId = result.current.pageRows(1);
    });

    expect(targetId).toBe(PAGE_DOWN_TARGET_ID);
    expect(virtualizerCalls.scrollToIndex).toHaveBeenLastCalledWith(
      PAGE_DOWN_TARGET_ROW,
      {
        align: "start",
      },
    );
  });

  test("reveals an off-screen row by centering it", () => {
    expect.hasAssertions();

    const rows = Array.from({ length: 10 }, (_, index) => note(index + 1)),
      { result } = renderHook(() => useTableCursor({ rows }));

    act(() => result.current.revealRow(REVEALED_ROW_ID));

    expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(
      REVEALED_ROW_INDEX,
      {
        align: "center",
      },
    );
  });

  test("marks and clears the cursor", () => {
    expect.hasAssertions();

    const rows = [note(1)],
      { result } = renderHook(() => useTableCursor({ rows }));

    act(() => result.current.markActiveNote(1));

    expect(result.current.activeNoteId).toBe(1);
    expect(result.current.lastActiveNoteIdRef.current).toBe(1);

    act(() => result.current.clearRowCursor());

    expect(result.current.activeNoteId).toBeUndefined();
    expect(result.current.focusedRowIdRef.current).toBeUndefined();
  });
});
