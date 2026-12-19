import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const ROW_HEIGHT = 45;
const THIRD_NOTE_ID = 3;
const VIEWPORT_HEIGHT = 200;
const PAGE_DOWN_TARGET_ROW = 4;
const PAGE_DOWN_TARGET_ID = PAGE_DOWN_TARGET_ROW + 1;
const REVEALED_ROW_INDEX = 7;
const REVEALED_ROW_ID = REVEALED_ROW_INDEX + 1;

const virtualizerCalls = { scrollToIndex: vi.fn() };

vi.mock("./useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        end: (index + 1) * ROW_HEIGHT,
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
      })),
    getTotalSize: () => count * ROW_HEIGHT,
    measureElement: () => {},
    scrollToIndex: (...args: unknown[]) => {
      virtualizerCalls.scrollToIndex(...args);
    },
    scrollToOffset: () => {},
  }),
}));

import { useTableCursor } from "./useTableCursor";
import type { Note } from "../types/domain";
import { makeNote } from "../test/fixtures";

function note(id: number): Note {
  return makeNote({ id });
}

function rowElement(): HTMLTableRowElement {
  const row = document.createElement("tr");

  row.tabIndex = -1;
  document.body.append(row);
  return row;
}

describe("useTableCursor", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    virtualizerCalls.scrollToIndex.mockClear();
  });

  test("focuses a mounted row and paints the cursor", () => {
    const rows = [note(1), note(2)];
    const { result } = renderHook(() => useTableCursor({ rows }));
    const row = rowElement();

    act(() => result.current.registerRowElement(1, row));
    act(() => result.current.requestFocus(1));

    expect(document.activeElement).toBe(row);
    expect(result.current.activeNoteId).toBe(1);
    expect(result.current.focusedRowIdRef.current).toBe(1);
  });

  test("queues focus for a row that has not mounted yet", () => {
    const rows = [note(1), note(2)];
    const after = vi.fn();
    const { result } = renderHook(() => useTableCursor({ rows }));

    act(() => result.current.requestFocus(2, { after }));

    expect(result.current.activeNoteId).toBe(2);
    expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(1, {
      align: "auto",
    });

    const row = rowElement();

    act(() => result.current.registerRowElement(2, row));

    expect(document.activeElement).toBe(row);
    expect(after).toHaveBeenCalledTimes(1);
  });

  test("moves the cursor and hands off before the first row", () => {
    const rows = [note(1), note(2), note(THIRD_NOTE_ID)];
    const { result } = renderHook(() => useTableCursor({ rows }));
    const first = rowElement();
    const second = rowElement();

    act(() => {
      result.current.registerRowElement(1, first);
      result.current.registerRowElement(2, second);
    });
    act(() => result.current.requestFocus(1));

    let targetId;

    act(() => {
      targetId = result.current.moveRowFocus(1);
    });

    expect(targetId).toBe(2);
    expect(result.current.activeNoteId).toBe(2);

    const onBeforeFirst = vi.fn();

    act(() => result.current.requestFocus(1));
    act(() => {
      targetId = result.current.moveRowFocus(-1, { onBeforeFirst });
    });

    expect(targetId).toBeNull();
    expect(onBeforeFirst).toHaveBeenCalledTimes(1);
    expect(result.current.activeNoteId).toBeNull();
  });

  test("pages from the focused row and pins the target to the top", () => {
    const rows = Array.from({ length: 10 }, (_, index) => note(index + 1));
    const { result } = renderHook(() => useTableCursor({ rows }));
    const scroller = document.createElement("div");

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
    const rows = Array.from({ length: 10 }, (_, index) => note(index + 1));
    const { result } = renderHook(() => useTableCursor({ rows }));

    act(() => result.current.revealRow(REVEALED_ROW_ID));

    expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(
      REVEALED_ROW_INDEX,
      {
        align: "center",
      },
    );
  });

  test("marks and clears the cursor", () => {
    const rows = [note(1)];
    const { result } = renderHook(() => useTableCursor({ rows }));

    act(() => result.current.markActiveNote(1));
    expect(result.current.activeNoteId).toBe(1);
    expect(result.current.lastActiveNoteIdRef.current).toBe(1);

    act(() => result.current.clearRowCursor());
    expect(result.current.activeNoteId).toBeNull();
    expect(result.current.focusedRowIdRef.current).toBeNull();
  });
});
