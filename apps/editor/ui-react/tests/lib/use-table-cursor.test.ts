import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableCursor from "../../src/lib/use-table-cursor";

var { makeNote } = fixturesModule;
type CursorApi = ReturnType<typeof useTableCursor>;
interface VirtualItemMock {
  end: number;
  index: number;
  key: number;
  size: number;
  start: number;
}
interface VirtualizerMock {
  getTotalSize: () => number;
  getVirtualItems: () => VirtualItemMock[];
  measureElement: () => void;
  scrollToIndex: (...arguments_: readonly unknown[]) => void;
  scrollToOffset: () => void;
}
interface VirtualizerModuleMock {
  default: ({ count }: { readonly count: number }) => VirtualizerMock;
}
interface CursorQueueTarget {
  readonly current: {
    readonly activeNoteId: number | undefined;
    readonly moveRowFocus: CursorApi["moveRowFocus"];
    readonly registerRowElement: CursorApi["registerRowElement"];
    readonly requestFocus: CursorApi["requestFocus"];
  };
}
const ROW_HEIGHT = 45,
  THIRD_NOTE_ID = 3,
  VIEWPORT_HEIGHT = 200,
  PAGE_DOWN_TARGET_ROW = 4,
  PAGE_DOWN_TARGET_ID = PAGE_DOWN_TARGET_ROW + 1,
  REVEALED_ROW_INDEX = 7,
  REVEALED_ROW_ID = REVEALED_ROW_INDEX + 1,
  virtualizerCalls = { scrollToIndex: vi.fn() },
  setupTest = function setupTest(): void {
    document.body.replaceChildren();
    virtualizerCalls.scrollToIndex.mockClear();
  },
  note = function note(id: number): DomainTypes.Note {
    return makeNote({ id });
  },
  rowElement = function rowElement(): HTMLTableRowElement {
    const row = document.createElement("tr");
    row.tabIndex = -1;
    document.body.append(row);
    return row;
  },
  renderCursor = function renderCursor(
    rows: readonly DomainTypes.Note[],
  ): CursorHarness {
    return renderHook(() => useTableCursor({ rows })).result;
  },
  setupCursorWithRows = function setupCursorWithRows(
    rows: readonly DomainTypes.Note[],
  ): CursorHarness {
    const cursor = renderCursor(rows),
      elements = rows.map(() => rowElement());
    for (const [index, row] of rows.entries()) {
      act(() => {
        cursor.current.registerRowElement(row.id, elements[index]);
      });
    }
    return cursor;
  },
  makeVirtualItems = function makeVirtualItems(
    count: number,
  ): VirtualItemMock[] {
    const returnValue = Array.from({ length: count }, (_, index) => {
      const returnValue = {
        end: (index + 1) * ROW_HEIGHT,
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
      };
      return returnValue;
    });
    return returnValue;
  },
  moveRowFocusBy = function moveRowFocusBy(
    moveRowFocus: CursorApi["moveRowFocus"],
    offset: number,
    options?: Parameters<CursorApi["moveRowFocus"]>[1],
  ): number | undefined {
    let targetId: number | undefined = 0;
    act(() => {
      targetId = moveRowFocus(offset, options);
    });
    return targetId;
  },
  verifyFocusesAMountedRowAndPaints =
    function verifyFocusesAMountedRowAndPaints(): void {
      const rows = [note(1), note(2)],
        { result } = renderHook(() => useTableCursor({ rows })),
        row = rowElement();
      act(() => {
        result.current.registerRowElement(1, row);
      });
      act(() => {
        result.current.requestFocus(1);
      });

      expect(document.activeElement).toBe(row);
      expect(result.current.activeNoteId).toBe(1);
      expect(result.current.focusedRowIdRef.current).toBe(1);
    },
  expectQueuedRowFocus = function expectQueuedRowFocus(
    cursor: CursorQueueTarget,
    after: () => void,
  ): void {
    expect(cursor.current.activeNoteId).toBe(2);
    expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(1, {
      align: "auto",
    });

    const row = rowElement();
    act(() => {
      cursor.current.registerRowElement(2, row);
    });

    expect(document.activeElement).toBe(row);
    expect(after).toHaveBeenCalledTimes(1);
  },
  verifyQueuesFocusForARowThat = function verifyQueuesFocusForARowThat(): void {
    const rows = [note(1), note(2)],
      after = vi.fn<() => void>(),
      { result } = renderHook(() => useTableCursor({ rows }));
    act(() => {
      result.current.requestFocus(2, { after });
    });

    expectQueuedRowFocus(result, after);
  },
  verifyForwardCursorMove = function verifyForwardCursorMove(
    cursor: CursorQueueTarget,
  ): void {
    act(() => {
      cursor.current.requestFocus(1);
    });

    expect(moveRowFocusBy(cursor.current.moveRowFocus, 1)).toBe(2);
    expect(cursor.current.activeNoteId).toBe(2);
  },
  verifyMovesTheCursorAndHandsOff =
    function verifyMovesTheCursorAndHandsOff(): void {
      const rows = [note(1), note(2), note(THIRD_NOTE_ID)],
        cursor = setupCursorWithRows(rows),
        onBeforeFirst = vi.fn<() => void>();
      verifyForwardCursorMove(cursor);
      act(() => {
        cursor.current.requestFocus(1);
      });

      expect(
        moveRowFocusBy(cursor.current.moveRowFocus, -1, { onBeforeFirst }),
      ).toBeUndefined();
      expect(onBeforeFirst).toHaveBeenCalledTimes(1);
      expect(cursor.current.activeNoteId).toBeUndefined();
    },
  prepareCursorScroller = function prepareCursorScroller(cursor: {
    readonly current: { readonly scrollRef: { readonly current: unknown } };
  }): void {
    const scroller = document.createElement("div");
    Object.defineProperty(scroller, "clientHeight", {
      value: VIEWPORT_HEIGHT,
    });
    Reflect.set(cursor.current.scrollRef, "current", scroller);
  },
  verifyPageRowTarget = function verifyPageRowTarget(
    targetId: number | undefined,
  ): void {
    expect(targetId).toBe(PAGE_DOWN_TARGET_ID);
    expect(virtualizerCalls.scrollToIndex).toHaveBeenLastCalledWith(
      PAGE_DOWN_TARGET_ROW,
      {
        align: "start",
      },
    );
  },
  verifyPagesFromTheFocusedRowAnd =
    function verifyPagesFromTheFocusedRowAnd(): void {
      const rows = Array.from({ length: 10 }, (_, index) => note(index + 1)),
        { result } = renderHook(() => useTableCursor({ rows }));
      prepareCursorScroller(result);
      act(() => {
        result.current.requestFocus(1);
      });
      let targetId: number | undefined = 0;
      act(() => {
        targetId = result.current.pageRows(1);
      });
      verifyPageRowTarget(targetId);
    },
  verifyRevealsAnOffScreenRowBy =
    function verifyRevealsAnOffScreenRowBy(): void {
      const rows = Array.from({ length: 10 }, (_, index) => note(index + 1)),
        { result } = renderHook(() => useTableCursor({ rows }));
      act(() => {
        result.current.revealRow(REVEALED_ROW_ID);
      });

      expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(
        REVEALED_ROW_INDEX,
        {
          align: "center",
        },
      );
    },
  verifyMarksAndClearsTheCursor =
    function verifyMarksAndClearsTheCursor(): void {
      const rows = [note(1)],
        { result } = renderHook(() => useTableCursor({ rows }));
      act(() => {
        result.current.markActiveNote(1);
      });

      expect(result.current.activeNoteId).toBe(1);
      expect(result.current.lastActiveNoteIdRef.current).toBe(1);

      act(() => {
        result.current.clearRowCursor();
      });

      expect(result.current.activeNoteId).toBeUndefined();
      expect(result.current.focusedRowIdRef.current).toBeUndefined();
    };

vi.mock("../../src/lib/use-virtualizer", (): VirtualizerModuleMock => {
  const returnValue = {
    default: ({ count }: { readonly count: number }): VirtualizerMock => {
      const returnValue = {
        getTotalSize: (): number => count * ROW_HEIGHT,
        getVirtualItems: (): VirtualItemMock[] => makeVirtualItems(count),
        measureElement: (): void => undefined,
        scrollToIndex: (...arguments_: readonly unknown[]): void => {
          virtualizerCalls.scrollToIndex(...arguments_);
        },
        scrollToOffset: (): void => undefined,
      };
      return returnValue;
    },
  };
  return returnValue;
});
interface CursorHarness {
  readonly current: CursorApi;
}

describe("useTableCursor 1", () => {
  test("focuses a mounted row and paints the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyFocusesAMountedRowAndPaints);
  });

  test("queues focus for a row that has not mounted yet", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyQueuesFocusForARowThat);
  });

  test("moves the cursor and hands off before the first row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyMovesTheCursorAndHandsOff);
  });
});

describe("useTableCursor 2", () => {
  test("pages from the focused row and pins the target to the top", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyPagesFromTheFocusedRowAnd);
  });

  test("reveals an off-screen row by centering it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyRevealsAnOffScreenRowBy);
  });

  test("marks and clears the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyMarksAndClearsTheCursor);
  });
});
