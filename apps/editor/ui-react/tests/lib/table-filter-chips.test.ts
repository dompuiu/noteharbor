import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import tableFilterChipsModule from "../../src/lib/table-filter-chips";

const { computeFilterChipBudget, computeFilterChipPlan, filterChipUnits } =
    tableFilterChipsModule,
  WIDE_LINE_WIDTH = 800,
  CONSTRAINED_LINE_WIDTH = 220,
  NARROW_LINE_WIDTH = 40,
  GROUP_LINE_WIDTH = 600,
  unit = function unit(
    value: string,
    overrides: Partial<FilterChipUnit> = {},
  ): FilterChipUnit {
    return {
      condition: {
        field: "grading_company",
        id: value,
        negated: false,
        value,
      },
      field: "grading_company",
      groupIndex: 0,
      index: 0,
      label: "Company",
      ...overrides,
    };
  };

type FilterChipUnit = ReturnType<typeof filterChipUnits>[number];

describe("computeFilterChipPlan", () => {
  test("keeps every unit when the line has room or no width is known", () => {
    expect.hasAssertions();
    expect(computeFilterChipPlan([unit("PMG")], WIDE_LINE_WIDTH)).toStrictEqual(
      {
        hiddenCount: 0,
        visibleCount: 1,
      },
    );
    expect(
      computeFilterChipPlan(
        [unit("A"), unit("B")],
        undefined as unknown as number,
      ),
    ).toStrictEqual({
      hiddenCount: 0,
      visibleCount: 2,
    });
  });

  test("gives the units that do not fit to the count chip", () => {
    expect.hasAssertions();

    const units = [
        unit("PMG"),
        unit("PCGS", { index: 1 }),
        unit("TQG", { index: 2 }),
        unit("NGC", { index: 3 }),
      ],
      plan = computeFilterChipPlan(units, CONSTRAINED_LINE_WIDTH);

    expect(plan.visibleCount).toBeGreaterThanOrEqual(1);
    expect(plan.visibleCount).toBeLessThan(units.length);
    expect(plan.visibleCount + plan.hiddenCount).toBe(units.length);
  });

  test("always keeps one chip on the line, even when it is wider than the budget", () => {
    expect.hasAssertions();

    const plan = computeFilterChipPlan([unit("A")], NARROW_LINE_WIDTH);

    expect(plan).toStrictEqual({ hiddenCount: 0, visibleCount: 1 });
  });

  test("adds the AND connector's cost to a new field group", () => {
    expect.hasAssertions();

    const group = [unit("PMG"), unit("PCGS", { groupIndex: 1, index: 0 })];

    expect(computeFilterChipPlan(group, GROUP_LINE_WIDTH).hiddenCount).toBe(0);
  });
});

describe("computeFilterChipBudget", () => {
  test("keeps the chips on the field's line while every condition fits there", () => {
    expect.hasAssertions();
    // 1160 card: 1140 inside, minus a 400px field, 260px of controls and the
    // Two 12px gaps, leaves 456px for the chips; one short unit fits whole.
    expect(
      computeFilterChipBudget({
        actionsWidth: 260,
        railWidth: 1160,
        units: [unit("PMG")],
      }),
    ).toStrictEqual({ availableWidth: 456, ownLine: false });
  });

  test("moves the chips down as soon as the line would need a +N", () => {
    expect.hasAssertions();
    // 900 card: 880 inside leaves 76px beside the field, which cannot hold
    // Both units whole. A count chip is not wanted up there, so the chips take
    // The full 880px row instead.
    expect(
      computeFilterChipBudget({
        actionsWidth: 380,
        railWidth: 900,
        units: [unit("PMG"), unit("PCGS", { index: 1 })],
      }),
    ).toStrictEqual({ availableWidth: 880, ownLine: true });
  });

  test("moves the chips down when the field's line has nothing left at all", () => {
    expect.hasAssertions();
    // 640 card: 620 inside cannot also hold the 400px field, 260px of controls
    // And the gaps, so the chip row takes the full 620px.
    expect(
      computeFilterChipBudget({
        actionsWidth: 260,
        railWidth: 640,
        units: [],
      }),
    ).toStrictEqual({ availableWidth: 620, ownLine: true });
  });

  test("keeps a lone condition on the line even when it truncates", () => {
    expect.hasAssertions();
    // 900 card: 880 inside, minus the 400px field, 380px of controls and the
    // Gaps, leaves 76px. There is no `+N` to show — the one chip truncates
    // Instead of hiding behind a count, so it stays where it is.
    expect(
      computeFilterChipBudget({
        actionsWidth: 380,
        railWidth: 900,
        units: [unit("PMG")],
      }),
    ).toStrictEqual({ availableWidth: 76, ownLine: false });
  });

  test("leaves the answer open until the controls are measured", () => {
    expect.hasAssertions();
    // Without a measured cluster the line break belongs to the stylesheet,
    // Which wraps the block when its content cannot fit; the plan shows every
    // Chip meanwhile.
    expect(
      computeFilterChipBudget({
        actionsWidth: undefined,
        railWidth: 1160,
        units: [unit("PMG"), unit("PCGS", { index: 1 })],
      }),
    ).toStrictEqual({ availableWidth: undefined, ownLine: false });
  });

  test("plans nothing against an unknown rail", () => {
    expect.hasAssertions();
    expect(
      computeFilterChipBudget({
        actionsWidth: 200,
        railWidth: undefined,
        units: [unit("PMG")],
      }),
    ).toStrictEqual({ availableWidth: undefined, ownLine: false });
  });
});

describe("filterChipUnits", () => {
  const conditions: DomainTypes.FilterCondition[] = [
    { field: "grading_company", id: "a", negated: false, value: "PMG" },
    { field: "grading_company", id: "b", negated: true, value: "PCGS" },
    { field: "catalog_number", id: "c", negated: false, value: "22" },
  ];

  test("walks the conditions in table order, one unit per chip", () => {
    expect.hasAssertions();
    expect(filterChipUnits(conditions)).toStrictEqual([
      {
        condition: conditions[0],
        field: "grading_company",
        groupIndex: 0,
        index: 0,
        label: "Company",
      },
      {
        condition: conditions[1],
        field: "grading_company",
        groupIndex: 0,
        index: 1,
        label: "Company",
      },
      {
        condition: conditions[2],
        field: "catalog_number",
        groupIndex: 1,
        index: 0,
        label: "Catalog",
      },
    ]);
  });

  test("is empty without conditions", () => {
    expect.hasAssertions();
    expect(filterChipUnits([])).toStrictEqual([]);
  });
});
