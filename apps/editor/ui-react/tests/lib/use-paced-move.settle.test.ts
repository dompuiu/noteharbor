import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import usePacedMove from "../../src/lib/use-paced-move";

interface PacedMoveView {
  readonly current: {
    readonly requestMove: (action: () => void) => void;
    readonly walking: boolean;
  };
}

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
  },
  renderPacedMove = function renderPacedMove(
    options?: Parameters<typeof usePacedMove>[0],
  ): PacedMoveView {
    const { result } = renderHook(() => usePacedMove(options));
    return result;
  },
  advanceTime = function advanceTime(milliseconds: number): void {
    act(() => {
      vi.advanceTimersByTime(milliseconds);
    });
  },
  requestMove = function requestMove(view: PacedMoveView): void {
    act(() => {
      view.current.requestMove(vi.fn<() => void>());
    });
  },
  advanceAndMove = function advanceAndMove(
    view: PacedMoveView,
    milliseconds: number,
  ): void {
    act(() => {
      vi.advanceTimersByTime(milliseconds);
      view.current.requestMove(vi.fn<() => void>());
    });
  },
  exerciseSingleTap = function exerciseSingleTap(): void {
    const result = renderPacedMove();
    requestMove(result);

    expect(result.current.walking).toBe(true);

    advanceTime(DEFAULT_DISCRETE_SETTLE_MS - 1);

    expect(result.current.walking).toBe(true);

    advanceTime(1);

    expect(result.current.walking).toBe(false);
  },
  exerciseContinuousWindow = function exerciseContinuousWindow(): void {
    const result = renderPacedMove();
    requestMove(result);
    advanceAndMove(result, DEFAULT_INTERVAL_MS);
    advanceTime(DEFAULT_SETTLE_MS - 1);

    expect(result.current.walking).toBe(true);

    advanceTime(1);

    expect(result.current.walking).toBe(false);
  },
  exerciseTapInsideInterval = function exerciseTapInsideInterval(): void {
    const result = renderPacedMove({
      continuousWindowMs: CUSTOM_CONTINUOUS_WINDOW_MS,
      discreteSettleMs: CUSTOM_DISCRETE_SETTLE_MS,
      intervalMs: CUSTOM_INTERVAL_MS,
      settleMs: CUSTOM_SETTLE_MS,
    });
    requestMove(result);
    advanceAndMove(result, MID_INTERVAL_MS);
    advanceTime(REMAINING_INTERVAL_MS);

    expect(result.current.walking).toBe(true);

    advanceTime(CUSTOM_DISCRETE_SETTLE_MS);

    expect(result.current.walking).toBe(false);
  },
  exerciseBurstSettle = function exerciseBurstSettle(): void {
    const result = renderPacedMove({
      discreteSettleMs: CUSTOM_DISCRETE_SETTLE_MS,
      intervalMs: DEFAULT_INTERVAL_MS,
      settleMs: DEFAULT_SETTLE_MS,
    });
    requestMove(result);
    advanceAndMove(result, DEFAULT_HALF_INTERVAL_MS);
    advanceTime(DEFAULT_HALF_INTERVAL_MS);

    expect(result.current.walking).toBe(true);

    advanceTime(DEFAULT_SETTLE_MS - 1);

    expect(result.current.walking).toBe(true);

    advanceTime(1);

    expect(result.current.walking).toBe(false);
  },
  exerciseWalkUntilSettled = function exerciseWalkUntilSettled(): void {
    const result = renderPacedMove({
      discreteSettleMs: DEFAULT_SETTLE_MS,
      intervalMs: DEFAULT_INTERVAL_MS,
      settleMs: DEFAULT_SETTLE_MS,
    });
    requestMove(result);

    expect(result.current.walking).toBe(true);

    advanceTime(DEFAULT_SETTLE_MS - 1);

    expect(result.current.walking).toBe(true);

    advanceTime(1);

    expect(result.current.walking).toBe(false);
  },
  exerciseRestartSettle = function exerciseRestartSettle(): void {
    const result = renderPacedMove({
      discreteSettleMs: DEFAULT_SETTLE_MS,
      intervalMs: DEFAULT_INTERVAL_MS,
      settleMs: DEFAULT_SETTLE_MS,
    });
    requestMove(result);
    advanceAndMove(result, DEFAULT_CONTINUOUS_WINDOW_MS);
    advanceTime(DEFAULT_SETTLE_MS - 1);

    expect(result.current.walking).toBe(true);

    advanceTime(1);

    expect(result.current.walking).toBe(false);
  },
  registerSingleTap = function registerSingleTap(): void {
    test("a single tap settles quickly", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseSingleTap);
    });
  },
  registerContinuousWindow = function registerContinuousWindow(): void {
    test("taps inside the continuous window keep the longer settle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseContinuousWindow);
    });
  },
  registerTapInsideInterval = function registerTapInsideInterval(): void {
    test("a tap just inside the interval still settles like a single tap", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseTapInsideInterval);
    });
  },
  registerBurst = function registerBurst(): void {
    test("a burst keeps walking true for the longer settle window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseBurstSettle);
    });
  },
  registerWalkUntilSettled = function registerWalkUntilSettled(): void {
    test("walking stays true until the settle window ends", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseWalkUntilSettled);
    });
  },
  registerRestart = function registerRestart(): void {
    test("another move restarts the settle window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseRestartSettle);
    });
  },
  registerSettleTiming = function registerSettleTiming(): void {
    describe("settle timing", () => {
      registerSingleTap();
      registerContinuousWindow();
      registerTapInsideInterval();
      registerBurst();
      registerWalkUntilSettled();
      registerRestart();
    });
  };

describe("usePacedMove", () => {
  registerSettleTiming();
});
