import type { Mock } from "vitest";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Tag } from "../types/domain";
import { computeVisibleTagPlan } from "./tagChipPlan";
import { makeTag } from "../test/fixtures";

// jsdom has no canvas backend, so the plan's text measure needs a stand-in
// whose widths are predictable (8px per character).
let measureText: Mock<(text: string) => { width: number }>;

beforeEach(() => {
  measureText = vi.fn((text: string) => ({
    width: String(text).length * 8,
  }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    font: "",
    measureText,
  } as unknown as CanvasRenderingContext2D);
});

describe("tag chip plan", () => {
  const tags: Tag[] = [
    makeTag({ id: 1, name: "aaa" }),
    makeTag({ id: 2, name: "bbbb" }),
    makeTag({ id: 3, name: "cc" }),
  ];

  test("a wide column shows every chip", () => {
    const plan = computeVisibleTagPlan(tags, 10_000);

    expect(plan.visibleTags).toEqual(tags);
    expect(plan.hiddenTags).toEqual([]);
  });

  test("a medium column keeps what fits and counts the rest", () => {
    const plan = computeVisibleTagPlan(tags, 80);

    expect(plan.visibleTags.map((tag) => tag.name)).toEqual(["aaa"]);
    expect(plan.hiddenTags.map((tag) => tag.name)).toEqual(["bbbb", "cc"]);
  });

  test("a narrow column keeps the +N counter even with no chip shown", () => {
    const plan = computeVisibleTagPlan(tags, 10);

    expect(plan.visibleTags).toEqual([]);
    expect(plan.hiddenTags).toEqual(tags);
  });

  test("repeated names reuse the cached measurement", () => {
    const first: Tag[] = [
      makeTag({ id: 1, name: "cache-alpha" }),
      makeTag({ id: 2, name: "cache-beta" }),
    ];
    computeVisibleTagPlan(first, 10_000);
    const callsAfterFirst = measureText.mock.calls.length;

    computeVisibleTagPlan(first, 10_000);
    expect(measureText).toHaveBeenCalledTimes(callsAfterFirst);
  });
});
