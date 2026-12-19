import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { usePacedMove } from "./usePacedMove";

const DEFAULT_INTERVAL_MS = 200;
const DEFAULT_SETTLE_MS = 300;
const DEFAULT_DISCRETE_SETTLE_MS = 120;
const DEFAULT_CONTINUOUS_WINDOW_MS = 250;
const CUSTOM_INTERVAL_MS = 200;
const CUSTOM_SETTLE_MS = 300;
const CUSTOM_DISCRETE_SETTLE_MS = 80;
const CUSTOM_CONTINUOUS_WINDOW_MS = 120;
const DEFAULT_HALF_INTERVAL_MS = DEFAULT_INTERVAL_MS / 2;
const MID_INTERVAL_MS = 150;
const REMAINING_INTERVAL_MS = CUSTOM_INTERVAL_MS - MID_INTERVAL_MS;
const LATEST_MOVE = 3;
const LONG_PAUSE_MS = 1000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("usePacedMove", () => {
  test("the first press moves immediately and later presses wait", () => {
    const { result } = renderHook(() => usePacedMove());
    const moves: number[] = [];

    act(() => {
      result.current.requestMove(() => moves.push(1));
      result.current.requestMove(() => moves.push(2));
      result.current.requestMove(() => moves.push(LATEST_MOVE));
    });

    expect(moves).toEqual([1]);

    act(() => {
      vi.advanceTimersByTime(DEFAULT_INTERVAL_MS - 1);
    });
    expect(moves).toEqual([1]);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    // Only the newest press in the window survives.
    expect(moves).toEqual([1, LATEST_MOVE]);
  });

  test("a press after the interval moves without waiting", () => {
    const { result } = renderHook(() => usePacedMove());
    const moves: number[] = [];

    act(() => {
      result.current.requestMove(() => moves.push(1));
    });

    act(() => {
      vi.advanceTimersByTime(DEFAULT_INTERVAL_MS);
      result.current.requestMove(() => moves.push(2));
    });

    expect(moves).toEqual([1, 2]);
  });

  test("a single tap settles quickly", () => {
    const { result } = renderHook(() => usePacedMove());

    act(() => {
      result.current.requestMove(() => {});
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(DEFAULT_DISCRETE_SETTLE_MS - 1);
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.walking).toBe(false);
  });

  test("taps inside the continuous window keep the longer settle", () => {
    const { result } = renderHook(() => usePacedMove());

    act(() => {
      result.current.requestMove(() => {});
    });
    act(() => {
      vi.advanceTimersByTime(DEFAULT_INTERVAL_MS);
      result.current.requestMove(() => {});
    });

    act(() => {
      vi.advanceTimersByTime(DEFAULT_SETTLE_MS - 1);
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.walking).toBe(false);
  });

  test("a tap just inside the interval still settles like a single tap", () => {
    const { result } = renderHook(() =>
      usePacedMove({
        intervalMs: CUSTOM_INTERVAL_MS,
        settleMs: CUSTOM_SETTLE_MS,
        discreteSettleMs: CUSTOM_DISCRETE_SETTLE_MS,
        continuousWindowMs: CUSTOM_CONTINUOUS_WINDOW_MS,
      }),
    );

    act(() => {
      result.current.requestMove(() => {});
    });
    act(() => {
      vi.advanceTimersByTime(MID_INTERVAL_MS);
      result.current.requestMove(() => {});
    });
    act(() => {
      vi.advanceTimersByTime(REMAINING_INTERVAL_MS);
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(CUSTOM_DISCRETE_SETTLE_MS);
    });
    expect(result.current.walking).toBe(false);
  });

  test("a burst keeps walking true for the longer settle window", () => {
    const { result } = renderHook(() =>
      usePacedMove({
        intervalMs: DEFAULT_INTERVAL_MS,
        settleMs: DEFAULT_SETTLE_MS,
        discreteSettleMs: CUSTOM_DISCRETE_SETTLE_MS,
      }),
    );

    act(() => {
      result.current.requestMove(() => {});
    });
    act(() => {
      vi.advanceTimersByTime(DEFAULT_HALF_INTERVAL_MS);
      result.current.requestMove(() => {});
    });
    act(() => {
      vi.advanceTimersByTime(DEFAULT_HALF_INTERVAL_MS);
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(DEFAULT_SETTLE_MS - 1);
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.walking).toBe(false);
  });

  test("walking stays true until the settle window ends", () => {
    const { result } = renderHook(() =>
      usePacedMove({
        intervalMs: DEFAULT_INTERVAL_MS,
        settleMs: DEFAULT_SETTLE_MS,
        discreteSettleMs: DEFAULT_SETTLE_MS,
      }),
    );

    act(() => {
      result.current.requestMove(() => {});
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(DEFAULT_SETTLE_MS - 1);
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.walking).toBe(false);
  });

  test("another move restarts the settle window", () => {
    const { result } = renderHook(() =>
      usePacedMove({
        intervalMs: DEFAULT_INTERVAL_MS,
        settleMs: DEFAULT_SETTLE_MS,
        discreteSettleMs: DEFAULT_SETTLE_MS,
      }),
    );

    act(() => {
      result.current.requestMove(() => {});
    });

    act(() => {
      vi.advanceTimersByTime(DEFAULT_CONTINUOUS_WINDOW_MS);
      result.current.requestMove(() => {});
    });

    act(() => {
      vi.advanceTimersByTime(DEFAULT_SETTLE_MS - 1);
    });
    expect(result.current.walking).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.walking).toBe(false);
  });

  test("cancelling drops the pending move without disturbing the next press", () => {
    const { result } = renderHook(() => usePacedMove());
    const moves: number[] = [];

    act(() => {
      result.current.requestMove(() => moves.push(1));
      result.current.requestMove(() => moves.push(2));
      result.current.cancelPendingMove();
    });

    act(() => {
      vi.advanceTimersByTime(DEFAULT_INTERVAL_MS);
    });
    expect(moves).toEqual([1]);

    act(() => {
      result.current.requestMove(() => moves.push(LATEST_MOVE));
    });
    expect(moves).toEqual([1, LATEST_MOVE]);
  });

  test("unmounting drops a pending move", () => {
    const { result, unmount } = renderHook(() => usePacedMove());
    const moves: number[] = [];

    act(() => {
      result.current.requestMove(() => moves.push(1));
      result.current.requestMove(() => moves.push(2));
    });

    unmount();

    act(() => {
      vi.advanceTimersByTime(LONG_PAUSE_MS);
    });

    expect(moves).toEqual([1]);
  });
});
