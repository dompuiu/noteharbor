import type DomainTypes from "../types/domain";
import tableFilterChipsMeasureModule from "./table-filter-chips-measure";
import tableFiltersModule from "./table-filters";

type FilterChipUnit = Parameters<
  typeof tableFilterChipsMeasureModule.unitWidth
>[0];

interface ChipPlan {
  readonly hiddenCount: number;
  readonly visibleCount: number;
}

interface ChipBudget {
  readonly availableWidth: number | undefined;
  readonly ownLine: boolean;
}

interface FilterChipBudgetOptions {
  readonly actionsWidth?: number;
  readonly railWidth?: number;
  readonly units: readonly FilterChipUnit[];
}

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
  // One chip always stays on the line: the chip itself truncates, and a lone
  // Condition hidden behind `+1` would say less than the value it names.
  fitChipPlan = function fitChipPlan(
    widths: readonly number[],
    budget: number,
  ): ChipPlan {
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
    return { hiddenCount: widths.length - 1, visibleCount: 1 };
  },
  chipUnitsForGroup = function chipUnitsForGroup(
    field: DomainTypes.FilterField,
    items: readonly DomainTypes.FilterCondition[],
    groupIndex: number,
  ): readonly FilterChipUnit[] {
    return items.map((condition, index) => {
      const unit: FilterChipUnit = {
        condition,
        field,
        groupIndex,
        index,
        label: filterFieldLabel(field),
      };
      return unit;
    });
  },
  filterChipUnits = function filterChipUnits(
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly FilterChipUnit[] {
    const units: FilterChipUnit[] = [];
    let groupIndex = 0;

    for (const { field, items } of groupConditions(conditions)) {
      units.push(...chipUnitsForGroup(field, items, groupIndex));
      groupIndex += 1;
    }
    return units;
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
  ): ChipPlan {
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
  ): ChipBudget {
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
  }: FilterChipBudgetOptions): ChipBudget {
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
