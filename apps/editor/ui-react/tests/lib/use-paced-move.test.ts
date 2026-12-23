import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import usePacedMove from "../../src/lib/use-paced-move";

const DEFAULT_INTERVAL_MS = 200,
  LATEST_MOVE = 3,
  LONG_PAUSE_MS = 1000,
  setupTest = function setupTest(): void {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  };

describe("usePacedMove", () => {
  describe("press pacing", () => {
    test("the first press moves immediately and later presses wait", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => usePacedMove()),
          moves: number[] = [];

        act(() => {
          result.current.requestMove(() => {
            moves.push(1);
          });
          result.current.requestMove(() => {
            moves.push(2);
          });
          result.current.requestMove(() => {
            moves.push(LATEST_MOVE);
          });
        });

        expect(moves).toStrictEqual([1]);

        act(() => {
          vi.advanceTimersByTime(DEFAULT_INTERVAL_MS - 1);
        });

        expect(moves).toStrictEqual([1]);

        act(() => {
          vi.advanceTimersByTime(1);
        });

        // Only the newest press in the window survives.
        expect(moves).toStrictEqual([1, LATEST_MOVE]);
      });
    });

    test("a press after the interval moves without waiting", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => usePacedMove()),
          moves: number[] = [];

        act(() => {
          result.current.requestMove(() => {
            moves.push(1);
          });
        });

        act(() => {
          vi.advanceTimersByTime(DEFAULT_INTERVAL_MS);
          result.current.requestMove(() => {
            moves.push(2);
          });
        });

        expect(moves).toStrictEqual([1, 2]);
      });
    });
  });

  describe("cancellation", () => {
    test("cancelling drops the pending move without disturbing the next press", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => usePacedMove()),
          moves: number[] = [];

        act(() => {
          result.current.requestMove(() => {
            moves.push(1);
          });
          result.current.requestMove(() => {
            moves.push(2);
          });
          result.current.cancelPendingMove();
        });

        act(() => {
          vi.advanceTimersByTime(DEFAULT_INTERVAL_MS);
        });

        expect(moves).toStrictEqual([1]);

        act(() => {
          result.current.requestMove(() => {
            moves.push(LATEST_MOVE);
          });
        });

        expect(moves).toStrictEqual([1, LATEST_MOVE]);
      });
    });

    test("unmounting drops a pending move", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result, unmount } = renderHook(() => usePacedMove()),
          moves: number[] = [];

        act(() => {
          result.current.requestMove(() => {
            moves.push(1);
          });
          result.current.requestMove(() => {
            moves.push(2);
          });
        });

        unmount();

        act(() => {
          vi.advanceTimersByTime(LONG_PAUSE_MS);
        });

        expect(moves).toStrictEqual([1]);
      });
    });
  });
});
