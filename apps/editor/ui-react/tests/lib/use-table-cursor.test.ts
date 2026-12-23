import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableCursor from "../../src/lib/use-table-cursor";

var { makeNote } = fixturesModule;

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
  moveRowFocusBy = function moveRowFocusBy(
    cursor: {
      readonly current: {
        readonly moveRowFocus: (
          offset: number,
          options?: {
            readonly onAfterFocus?: (noteId: number) => void;
            readonly onBeforeFirst?: () => void;
          },
        ) => number | undefined;
      };
    },
    offset: number,
    options?: Parameters<CursorHarness["current"]["moveRowFocus"]>[1],
  ): number | undefined {
    let targetId: number | undefined = 0;
    act(() => {
      targetId = cursor.current.moveRowFocus(offset, options);
    });
    return targetId;
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: (...arguments_: readonly unknown[]) => void;
      scrollToOffset: () => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: (...arguments_: readonly unknown[]) => void;
        scrollToOffset: () => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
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
          measureElement: (): void => {},
          scrollToIndex: (...arguments_: readonly unknown[]): void => {
            virtualizerCalls.scrollToIndex(...arguments_);
          },
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

interface CursorHarness {
  readonly current: ReturnType<typeof useTableCursor>;
}

describe("useTableCursor", () => {
  test("focuses a mounted row and paints the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("queues focus for a row that has not mounted yet", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const rows = [note(1), note(2)],
        after = vi.fn<() => void>(),
        { result } = renderHook(() => useTableCursor({ rows }));

      act(() => {
        result.current.requestFocus(2, { after });
      });

      expect(result.current.activeNoteId).toBe(2);
      expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(1, {
        align: "auto",
      });

      {
        const row = rowElement();

        act(() => {
          result.current.registerRowElement(2, row);
        });

        expect(document.activeElement).toBe(row);
      }

      expect(after).toHaveBeenCalledTimes(1);
    });
  });

  test("moves the cursor and hands off before the first row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const rows = [note(1), note(2), note(THIRD_NOTE_ID)],
        cursor = setupCursorWithRows(rows),
        onBeforeFirst = vi.fn<() => void>();

      act(() => {
        cursor.current.requestFocus(1);
      });

      expect(moveRowFocusBy(cursor, 1)).toBe(2);
      expect(cursor.current.activeNoteId).toBe(2);

      act(() => {
        cursor.current.requestFocus(1);
      });

      expect(moveRowFocusBy(cursor, -1, { onBeforeFirst })).toBeUndefined();
      expect(onBeforeFirst).toHaveBeenCalledTimes(1);
      expect(cursor.current.activeNoteId).toBeUndefined();
    });
  });

  test("pages from the focused row and pins the target to the top", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const rows = Array.from({ length: 10 }, (_, index) => note(index + 1)),
        { result } = renderHook(() => useTableCursor({ rows })),
        scroller = document.createElement("div");

      Object.defineProperty(scroller, "clientHeight", {
        value: VIEWPORT_HEIGHT,
      });
      result.current.scrollRef.current = scroller;

      act(() => {
        result.current.requestFocus(1);
      });

      let targetId: number | undefined = 0;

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
  });

  test("reveals an off-screen row by centering it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("marks and clears the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });
});
