import { type Mock, describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import tagChipPlanModule from "../../src/lib/tag-chip-plan";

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
  },
  isCanvasRenderingContext = function isCanvasRenderingContext(
    value: unknown,
  ): value is CanvasRenderingContext2D {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "measureText" in value
    );
  };

var { computeVisibleTagPlan } = tagChipPlanModule,
  { makeTag } = fixturesModule,
  tags: DomainTypes.Tag[] = [
    makeTag({ id: 1, name: "aaa" }),
    makeTag({ id: 2, name: "bbbb" }),
    makeTag({ id: 3, name: "cc" }),
  ],
  setupTest = function setupTest(): void {
    measureText.current = vi.fn((text: string) => {
      const returnValue = {
        width: text.length * CHAR_WIDTH_PX,
      };
      return returnValue;
    });
    const context = {
      font: "",
      measureText: measureText.current,
    };
    if (!isCanvasRenderingContext(context)) {
      throw new TypeError("Expected a canvas rendering context");
    }
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context,
    );
  },
  registerWideColumnTest = function registerWideColumnTest(): void {
    test("a wide column shows every chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const plan = computeVisibleTagPlan(tags, WIDE_COLUMN_WIDTH);

        expect(plan.visibleTags).toStrictEqual(tags);
        expect(plan.hiddenTags).toStrictEqual([]);
      });
    });
  },
  registerMediumColumnTest = function registerMediumColumnTest(): void {
    test("a medium column keeps what fits and counts the rest", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const plan = computeVisibleTagPlan(tags, MEDIUM_COLUMN_WIDTH);

        expect(plan.visibleTags.map((tag) => tag.name)).toStrictEqual(["aaa"]);
        expect(plan.hiddenTags.map((tag) => tag.name)).toStrictEqual([
          "bbbb",
          "cc",
        ]);
      });
    });
  },
  registerNarrowColumnTest = function registerNarrowColumnTest(): void {
    test("a narrow column keeps the +N counter even with no chip shown", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const plan = computeVisibleTagPlan(tags, NARROW_COLUMN_WIDTH);

        expect(plan.visibleTags).toStrictEqual([]);
        expect(plan.hiddenTags).toStrictEqual(tags);
      });
    });
  },
  registerCachedMeasurementTest =
    function registerCachedMeasurementTest(): void {
      test("repeated names reuse the cached measurement", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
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
    };

describe("tag chip plan", () => {
  registerWideColumnTest();
  registerMediumColumnTest();
  registerNarrowColumnTest();
  registerCachedMeasurementTest();
});
