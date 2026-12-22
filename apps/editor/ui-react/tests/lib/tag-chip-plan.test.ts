import { type Mock, describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import tagChipPlanModule from "../../src/lib/tag-chip-plan";

var { computeVisibleTagPlan } = tagChipPlanModule,
  { makeTag } = fixturesModule,
  setupTest = function setupTest(): void {
    measureText.current = vi.fn((text: string) => {
      const returnValue = {
        width: text.length * CHAR_WIDTH_PX,
      };
      return returnValue;
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      font: "",
      measureText: measureText.current,
    } as unknown as CanvasRenderingContext2D);
  };

// `jsdom` has no canvas backend, so the plan's text measure needs a stand-in
// Whose widths are predictable (CHAR_WIDTH_PX per character).
const CHAR_WIDTH_PX = 8,
  WIDE_COLUMN_WIDTH = 10_000,
  MEDIUM_COLUMN_WIDTH = 80,
  NARROW_COLUMN_WIDTH = 10,
  measureText: {
    current: Mock<(text: string) => { width: number }>;
  } = {
    current: vi.fn((text: string) => {
      const returnValue = {
        width: text.length * CHAR_WIDTH_PX,
      };
      return returnValue;
    }),
  };

describe("tag chip plan", () => {
  const tags: DomainTypes.Tag[] = [
    makeTag({ id: 1, name: "aaa" }),
    makeTag({ id: 2, name: "bbbb" }),
    makeTag({ id: 3, name: "cc" }),
  ];

  test("a wide column shows every chip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const plan = computeVisibleTagPlan(tags, WIDE_COLUMN_WIDTH);

      expect(plan.visibleTags).toStrictEqual(tags);
      expect(plan.hiddenTags).toStrictEqual([]);
    });
  });

  test("a medium column keeps what fits and counts the rest", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const plan = computeVisibleTagPlan(tags, MEDIUM_COLUMN_WIDTH);

      expect(plan.visibleTags.map((tag) => tag.name)).toStrictEqual(["aaa"]);
      expect(plan.hiddenTags.map((tag) => tag.name)).toStrictEqual([
        "bbbb",
        "cc",
      ]);
    });
  });

  test("a narrow column keeps the +N counter even with no chip shown", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const plan = computeVisibleTagPlan(tags, NARROW_COLUMN_WIDTH);

      expect(plan.visibleTags).toStrictEqual([]);
      expect(plan.hiddenTags).toStrictEqual(tags);
    });
  });

  test("repeated names reuse the cached measurement", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const first: DomainTypes.Tag[] = [
        makeTag({ id: 1, name: "cache-alpha" }),
        makeTag({ id: 2, name: "cache-beta" }),
      ];
      computeVisibleTagPlan(first, WIDE_COLUMN_WIDTH);
      {
        const callsAfterFirst = measureText.current.mock.calls.length;

        computeVisibleTagPlan(first, WIDE_COLUMN_WIDTH);

        expect(measureText.current).toHaveBeenCalledTimes(callsAfterFirst);
      }
    });
  });
});
