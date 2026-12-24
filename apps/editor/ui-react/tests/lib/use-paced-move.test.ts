import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import usePacedMove from "../../src/lib/use-paced-move";

interface PacedMoveView {
  readonly current: {
    readonly cancelPendingMove: () => void;
    readonly requestMove: (action: () => void) => void;
  };
}

const DEFAULT_INTERVAL_MS = 200,
  LATEST_MOVE = 3,
  LONG_PAUSE_MS = 1000,
  setupTest = function setupTest(): void {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  },
  advanceTime = function advanceTime(milliseconds: number): void {
    act(() => {
      vi.advanceTimersByTime(milliseconds);
    });
  },
  scheduleMoves = function scheduleMoves(
    view: PacedMoveView,
    pushMove: (value: number) => void,
    values: readonly number[],
  ): void {
    act(() => {
      for (const value of values) {
        view.current.requestMove(() => {
          pushMove(value);
        });
      }
    });
  },
  exerciseFirstPressPacing = function exerciseFirstPressPacing(): void {
    const { result } = renderHook(() => usePacedMove()),
      moves: number[] = [],
      pushMove = (value: number): void => {
        moves.push(value);
      };
    scheduleMoves(result, pushMove, [1, 2, LATEST_MOVE]);

    expect(moves).toStrictEqual([1]);

    advanceTime(DEFAULT_INTERVAL_MS - 1);

    expect(moves).toStrictEqual([1]);

    advanceTime(1);

    // Only the newest press in the window survives.
    expect(moves).toStrictEqual([1, LATEST_MOVE]);
  },
  exercisePressAfterInterval = function exercisePressAfterInterval(): void {
    const { result } = renderHook(() => usePacedMove()),
      moves: number[] = [],
      pushMove = (value: number): void => {
        moves.push(value);
      };
    scheduleMoves(result, pushMove, [1]);
    act(() => {
      vi.advanceTimersByTime(DEFAULT_INTERVAL_MS);
      result.current.requestMove(() => {
        pushMove(2);
      });
    });

    expect(moves).toStrictEqual([1, 2]);
  },
  exerciseCancelPendingMove = function exerciseCancelPendingMove(): void {
    const { result } = renderHook(() => usePacedMove()),
      moves: number[] = [],
      pushMove = (value: number): void => {
        moves.push(value);
      };
    scheduleMoves(result, pushMove, [1, 2]);
    act(() => {
      result.current.cancelPendingMove();
    });
    advanceTime(DEFAULT_INTERVAL_MS);

    expect(moves).toStrictEqual([1]);

    scheduleMoves(result, pushMove, [LATEST_MOVE]);

    expect(moves).toStrictEqual([1, LATEST_MOVE]);
  },
  exerciseUnmountDropsMove = function exerciseUnmountDropsMove(): void {
    const { result, unmount } = renderHook(() => usePacedMove()),
      moves: number[] = [],
      pushMove = (value: number): void => {
        moves.push(value);
      };
    scheduleMoves(result, pushMove, [1, 2]);

    unmount();
    advanceTime(LONG_PAUSE_MS);

    expect(moves).toStrictEqual([1]);
  },
  registerFirstPressTest = function registerFirstPressTest(): void {
    test("the first press moves immediately and later presses wait", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseFirstPressPacing);
    });
  },
  registerAfterIntervalTest = function registerAfterIntervalTest(): void {
    test("a press after the interval moves without waiting", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exercisePressAfterInterval);
    });
  },
  registerCancelTest = function registerCancelTest(): void {
    test("cancelling drops the pending move without disturbing the next press", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseCancelPendingMove);
    });
  },
  registerUnmountTest = function registerUnmountTest(): void {
    test("unmounting drops a pending move", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseUnmountDropsMove);
    });
  },
  registerPressPacing = function registerPressPacing(): void {
    describe("press pacing", () => {
      registerFirstPressTest();
      registerAfterIntervalTest();
    });
  },
  registerCancellation = function registerCancellation(): void {
    describe("cancellation", () => {
      registerCancelTest();
      registerUnmountTest();
    });
  };

describe("usePacedMove", () => {
  registerPressPacing();
  registerCancellation();
});
