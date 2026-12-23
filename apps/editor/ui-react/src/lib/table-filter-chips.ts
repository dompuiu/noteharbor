import type DomainTypes from "../types/domain";
import tableFilterChipsMeasureModule from "./table-filter-chips-measure";
import tableFiltersModule from "./table-filters";

type FilterChipUnit = Parameters<
  typeof tableFilterChipsMeasureModule.unitWidth
>[0];

// The conditions as the chip line reads them: one unit per chip, in table
// Order, carrying the connector it follows ("and" for a new field, "or" for
// The next value of the same one). The rail and the budget plan the same list,
// So the count a `+N` promises can never drift from the chips on the line.
const { filterFieldLabel, groupConditions } = tableFiltersModule,
  {
    clearAllReserve,
    filterFieldWidth,
    lineSafety,
    measureMore,
    positiveWidth,
    railChipGap,
    railChipPadding,
    unitGap,
    unitWidth,
  } = tableFilterChipsMeasureModule,
  // Returns how many units stay on the line. One unit is always visible, even
  // When its chip is wider than the budget: the chip truncates, and a lone
  // Condition hidden behind `+1` would say less than the value it names.
  totalChipWidth = function totalChipWidth(widths: readonly number[]): number {
    let fullWidth = 0;

    for (const [index, width] of widths.entries()) {
      fullWidth += width;
      if (index > 0) {
        fullWidth += unitGap;
      }
    }

    return fullWidth;
  },
  widthForVisibleCount = function widthForVisibleCount(
    widths: readonly number[],
    visibleCount: number,
  ): number {
    const hiddenCount = widths.length - visibleCount;

    let width = measureMore(`+${hiddenCount}`) + unitGap;

    for (let index = 0; index < visibleCount; index += 1) {
      width += widths[index] + unitGap;
    }

    return width;
  },
  fitChipPlan = function fitChipPlan(
    widths: readonly number[],
    budget: number,
  ): { hiddenCount: number; visibleCount: number } {
    for (
      let visibleCount = widths.length - 1;
      visibleCount >= 1;
      visibleCount -= 1
    ) {
      if (widthForVisibleCount(widths, visibleCount) <= budget) {
        return {
          hiddenCount: widths.length - visibleCount,
          visibleCount,
        };
      }
    }

    // One chip always stays on the line: the chip itself truncates, and a lone
    // Condition hidden behind `+1` would say less than the value it names.
    return { hiddenCount: widths.length - 1, visibleCount: 1 };
  },
  filterChipUnits = function filterChipUnits(
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly FilterChipUnit[] {
    return groupConditions(conditions).flatMap(
      (
        {
          field,
          items,
        }: {
          readonly field: DomainTypes.FilterField;
          readonly items: readonly DomainTypes.FilterCondition[];
        },
        groupIndex: number,
      ) => {
        const returnValue = items.map((condition, index) => {
          const returnValue = {
            condition,
            field,
            groupIndex,
            index,
            label: filterFieldLabel(field),
          };
          return returnValue;
        });
        return returnValue;
      },
    );
  },
  // Decides how much width the chips may use and whether they can stay beside
  // The field at all. They leave the field's line the moment the inline plan
  // Would hide a condition behind `+N`, even when a truncated chip would fit:
  // The count belongs to a row with room to name what it hides. A lone condition
  // Never needs the count, so it stays inline and truncates. The own-line case
  // Reports the rail's whole content box, because that is the row it gets. Until
  // The trailing cluster is measured the answer is "unknown", which the plan
  // Reads as "show everything" and the stylesheet as "wrap if you must".
  computeFilterChipPlan = function computeFilterChipPlan(
    units: readonly FilterChipUnit[],
    availableWidth: number,
  ): { hiddenCount: number; visibleCount: number } {
    if (units.length === 0) {
      return { hiddenCount: 0, visibleCount: 0 };
    }

    if (!Number.isFinite(availableWidth) || availableWidth <= 0) {
      return { hiddenCount: 0, visibleCount: units.length };
    }

    const widths = units.map((unit) => unitWidth(unit)),
      budget = availableWidth - clearAllReserve - lineSafety;

    if (totalChipWidth(widths) <= budget) {
      return { hiddenCount: 0, visibleCount: units.length };
    }

    return fitChipPlan(widths, budget);
  },
  budgetForInlineWidth = function budgetForInlineWidth(
    units: readonly FilterChipUnit[],
    innerWidth: number,
    inlineWidth: number,
  ): { availableWidth: number | undefined; ownLine: boolean } {
    if (
      inlineWidth <= 0 ||
      computeFilterChipPlan(units, inlineWidth).hiddenCount > 0
    ) {
      return { availableWidth: innerWidth, ownLine: true };
    }

    return { availableWidth: inlineWidth, ownLine: false };
  },
  computeFilterChipBudget = function computeFilterChipBudget({
    actionsWidth,
    railWidth,
    units,
  }: {
    readonly actionsWidth?: number;
    readonly railWidth?: number;
    readonly units: readonly FilterChipUnit[];
  }): { availableWidth: number | undefined; ownLine: boolean } {
    const validRailWidth = positiveWidth(railWidth),
      validActionsWidth = positiveWidth(actionsWidth);

    if (validRailWidth === undefined || validActionsWidth === undefined) {
      return { availableWidth: undefined, ownLine: false };
    }

    {
      const innerWidth = validRailWidth - railChipPadding,
        inlineWidth =
          innerWidth - filterFieldWidth - validActionsWidth - railChipGap * 2;

      return budgetForInlineWidth(units, innerWidth, inlineWidth);
    }
  },
  tableFilterChipsModule = {
    computeFilterChipBudget,
    computeFilterChipPlan,
    filterChipUnits,
  };

export default tableFilterChipsModule;
