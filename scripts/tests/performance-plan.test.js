// Fixture plan tests for the real-browser benchmark.

/* eslint-disable eslint/one-var -- Test constants and helper declarations stay separate for readability. */

import { describe, expect, test } from "vitest";
import performanceSupport from "./performance-support.js";
import planModule from "../performance/plan.js";

const {
    FILTER_QUERY,
    LARGE_COLLECTIONS,
    LARGE_FIXTURE,
    LARGE_PRIMARY,
    LAST_LARGE_INDEX,
    LAST_SMALL_INDEX,
    SHOWCASE_CARDS,
    SMALL_COLLECTIONS,
    SMALL_FIXTURE,
    SMALL_PRIMARY,
  } = performanceSupport,
  { FIXTURE_SIZES, createFixturePlan } = planModule;

/**
@param {import("../performance/plan.js").FixturePlan} plan
@returns {number}
*/
const planTotal = function planTotal(plan) {
  return plan.collections.reduce(
    (sum, collection) => sum + collection.noteCount,
    0,
  );
};

/**
@param {import("../performance/plan.js").FixturePlan} plan
@param {number} primaryNotes
@param {number} collections
@returns {void}
*/
const expectPlanShape = function expectPlanShape(
  plan,
  primaryNotes,
  collections,
) {
  expect(plan).toMatchObject({
    primaryNoteCount: primaryNotes,
    showcaseCards: SHOWCASE_CARDS,
    totalNotes: plan.size,
  });
  expect(plan.collections).toHaveLength(collections);
  expect(plan.collections[0]).toMatchObject({ noteCount: primaryNotes });
};

describe("performance fixture plan small fixture", () => {
  test("5000 notes split into a primary list plus many collections", () => {
    expect.hasAssertions();

    const plan = createFixturePlan(SMALL_FIXTURE);

    expectPlanShape(plan, SMALL_PRIMARY, SMALL_COLLECTIONS);

    expect(plan.size).toBe(SMALL_FIXTURE);
    expect(planTotal(plan)).toBe(SMALL_FIXTURE);
    expect(
      plan.collections.every((collection) => collection.noteCount > 0),
    ).toBe(true);
  });
});

describe("performance fixture plan large fixture", () => {
  test("20000 notes scale to a larger primary list and collection set", () => {
    expect.hasAssertions();

    const plan = createFixturePlan(LARGE_FIXTURE);

    expectPlanShape(plan, LARGE_PRIMARY, LARGE_COLLECTIONS);

    expect(plan.size).toBe(LARGE_FIXTURE);
    expect(plan.collections[LAST_LARGE_INDEX].startNoteId).toBeLessThanOrEqual(
      LARGE_FIXTURE,
    );
  });
});

describe("performance fixture plan determinism", () => {
  test("collection note ids are contiguous and plan output is deterministic", () => {
    expect.hasAssertions();

    const first = createFixturePlan(SMALL_FIXTURE),
      second = createFixturePlan(SMALL_FIXTURE);

    expect(first).toStrictEqual(second);
    expect(first.filterQuery).toBe(FILTER_QUERY);
    expect(first.collections[1].startNoteId).toBe(
      first.collections[0].startNoteId + first.collections[0].noteCount,
    );
    expect(first.collections[LAST_SMALL_INDEX].startNoteId).toBeLessThan(
      SMALL_FIXTURE,
    );
  });
});

describe("performance fixture plan sizes", () => {
  test("supported sizes are numeric and ordered", () => {
    expect.hasAssertions();

    expect(FIXTURE_SIZES).toStrictEqual([SMALL_FIXTURE, LARGE_FIXTURE]);
  });
});
