// Scroll summary tests for the real-browser benchmark.

/* eslint-disable eslint/one-var -- Test constants and helper declarations stay separate for readability. */
/* oxlint-disable eslint/max-lines-per-function -- Assertion tables keep setup and checks together. */
import { describe, expect, test } from "vitest";
import measureScrollModule from "../performance/measure-scroll.js";

const { summarizeScroll } = measureScrollModule,
  FRAME_MS = 16.6667,
  TWO_FRAME_SPANS = 2,
  SIX_FRAME_SPANS = 6,
  STEADY_INTERVAL_MS = FRAME_MS * TWO_FRAME_SPANS,
  STALL_INTERVAL_MS = FRAME_MS * SIX_FRAME_SPANS,
  STEADY_FRAMES = 10,
  BURST_PAIRS = 5,
  STEADY_RATIO = 0.5,
  BURST_RATIO = 0.714,
  STEADY_FPS = 30,
  BURST_FPS = 17.1,
  FAST_FPS = 60,
  STEADY_P95_MS = 33.33,
  STALL_P95_MS = 100;

/** @returns {number[]} */
const steadyIntervals = function steadyIntervals() {
  return Array.from({ length: STEADY_FRAMES }, () => STEADY_INTERVAL_MS);
};

/** @returns {number[]} */
const burstIntervals = function burstIntervals() {
  /** @type {number[]} */
  const intervals = [];
  for (let pair = 0; pair < BURST_PAIRS; pair += 1) {
    intervals.push(FRAME_MS, STALL_INTERVAL_MS);
  }
  return intervals;
};

/** @param {readonly number[]} intervals @returns {number} */
const elapsedFor = function elapsedFor(intervals) {
  return intervals.reduce((sum, interval) => sum + interval, 0);
};

describe("performance scroll summary", () => {
  test("steady slow frames drop half their slots", () => {
    expect.hasAssertions();

    const intervals = steadyIntervals(),
      summary = summarizeScroll({
        elapsedMs: elapsedFor(intervals),
        intervals,
      });

    expect(summary.droppedFrameRatio).toBe(STEADY_RATIO);
    expect(summary.fps).toBe(STEADY_FPS);
    expect(summary.frameP95Ms).toBe(STEADY_P95_MS);
    expect(summary.frames).toBe(STEADY_FRAMES);
  });

  test("bursty frames score worse than steady frames at a slower cadence", () => {
    expect.hasAssertions();

    const intervals = burstIntervals(),
      summary = summarizeScroll({
        elapsedMs: elapsedFor(intervals),
        intervals,
      });

    expect(summary.droppedFrameRatio).toBe(BURST_RATIO);
    expect(summary.fps).toBe(BURST_FPS);
    expect(summary.frameP95Ms).toBe(STALL_P95_MS);
    expect(summary.frames).toBe(intervals.length);
  });

  test("on-cadence frames drop nothing and empty input stays zero", () => {
    expect.hasAssertions();

    const intervals = steadyIntervals().map(() => FRAME_MS),
      summary = summarizeScroll({
        elapsedMs: elapsedFor(intervals),
        intervals,
      }),
      empty = summarizeScroll({ elapsedMs: 0, intervals: [] });

    expect(summary.droppedFrameRatio).toBe(0);
    expect(summary.fps).toBe(FAST_FPS);
    expect(empty).toStrictEqual({
      droppedFrameRatio: 0,
      fps: 0,
      frameP95Ms: 0,
      frames: 0,
    });
  });
});
