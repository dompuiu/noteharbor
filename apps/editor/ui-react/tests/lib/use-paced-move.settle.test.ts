import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import usePacedMove from "../../src/lib/use-paced-move";

const DEFAULT_INTERVAL_MS = 200,
  DEFAULT_SETTLE_MS = 300,
  DEFAULT_DISCRETE_SETTLE_MS = 120,
  DEFAULT_CONTINUOUS_WINDOW_MS = 250,
  CUSTOM_INTERVAL_MS = 200,
  CUSTOM_SETTLE_MS = 300,
  CUSTOM_DISCRETE_SETTLE_MS = 80,
  CUSTOM_CONTINUOUS_WINDOW_MS = 120,
  DEFAULT_HALF_INTERVAL_MS = DEFAULT_INTERVAL_MS / 2,
  MID_INTERVAL_MS = 150,
  REMAINING_INTERVAL_MS = CUSTOM_INTERVAL_MS - MID_INTERVAL_MS,
  setupTest = function setupTest(): void {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  };

describe("usePacedMove", () => {
  describe("settle timing", () => {
    test("a single tap settles quickly", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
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
    });

    test("taps inside the continuous window keep the longer settle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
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
    });

    test("a tap just inside the interval still settles like a single tap", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => {
          const returnValue = usePacedMove({
            continuousWindowMs: CUSTOM_CONTINUOUS_WINDOW_MS,
            discreteSettleMs: CUSTOM_DISCRETE_SETTLE_MS,
            intervalMs: CUSTOM_INTERVAL_MS,
            settleMs: CUSTOM_SETTLE_MS,
          });
          return returnValue;
        });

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
    });

    test("a burst keeps walking true for the longer settle window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => {
          const returnValue = usePacedMove({
            discreteSettleMs: CUSTOM_DISCRETE_SETTLE_MS,
            intervalMs: DEFAULT_INTERVAL_MS,
            settleMs: DEFAULT_SETTLE_MS,
          });
          return returnValue;
        });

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
    });

    test("walking stays true until the settle window ends", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => {
          const returnValue = usePacedMove({
            discreteSettleMs: DEFAULT_SETTLE_MS,
            intervalMs: DEFAULT_INTERVAL_MS,
            settleMs: DEFAULT_SETTLE_MS,
          });
          return returnValue;
        });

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
    });

    test("another move restarts the settle window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => {
          const returnValue = usePacedMove({
            discreteSettleMs: DEFAULT_SETTLE_MS,
            intervalMs: DEFAULT_INTERVAL_MS,
            settleMs: DEFAULT_SETTLE_MS,
          });
          return returnValue;
        });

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
    });
  });
});
