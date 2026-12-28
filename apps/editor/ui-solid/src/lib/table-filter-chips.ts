/* oxlint-disable import/no-named-export -- Module exports its public types beside the default object. */
import type DomainTypes from "../types/domain";
import tableFiltersModule from "./table-filters";

interface FilterChipUnit {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.FilterField;
  readonly groupIndex: number;
  readonly index: number;
  readonly label: string;
}

interface ChipPlan {
  readonly hiddenCount: number;
  readonly visibleCount: number;
}

interface ChipBudget {
  readonly availableWidth: number | undefined;
  readonly ownLine: boolean;
}

const CLEAR_ALL_WIDTH = 70,
  LINE_SLACK = 6,
  LABEL_GAP = 6,
  OR_GAP = 11,
  AND_GAP = 21,
  UNIT_GAP = 4,
  CHIP_CHROME = 30,
  MORE_CHROME = 14,
  RAIL_PAD = 20,
  RAIL_GAP = 12,
  FIELD_WIDTH = 400,
  VALUE_CHAR_WIDTH = 6.8,
  LABEL_CHAR_WIDTH = 6.2,
  MORE_CHAR_WIDTH = 7,
  valueWidth = (text: string): number =>
    Math.ceil(text.length * VALUE_CHAR_WIDTH),
  labelWidth = (text: string): number =>
    Math.ceil(text.length * LABEL_CHAR_WIDTH),
  moreWidth = (text: string): number =>
    Math.ceil(text.length * MORE_CHAR_WIDTH) + MORE_CHROME,
  validWidth = function validWidth(
    value: number | undefined,
  ): number | undefined {
    if (value === undefined || !Number.isFinite(value) || value <= 0) {
      return undefined;
    }
    return value;
  },
  emptyPlan = function emptyPlan(visibleCount: number): ChipPlan {
    return { hiddenCount: 0, visibleCount };
  },
  fullWidthOf = function fullWidthOf(widths: readonly number[]): number {
    let total = 0;
    for (const [index, width] of widths.entries()) {
      if (index > 0) {
        total += UNIT_GAP;
      }
      total += width;
    }
    return total;
  },
  hiddenRowWidth = function hiddenRowWidth(
    widths: readonly number[],
    count: number,
  ): number {
    const hidden = widths.length - count;
    let row = moreWidth(`+${String(hidden)}`) + UNIT_GAP;
    for (let index = 0; index < count; index += 1) {
      row += widths[index] + UNIT_GAP;
    }
    return row;
  },
  fitChipCount = function fitChipCount(
    widths: readonly number[],
    budget: number,
  ): number | undefined {
    for (let count = widths.length - 1; count >= 1; count -= 1) {
      if (hiddenRowWidth(widths, count) <= budget) {
        return count;
      }
    }
    return undefined;
  },
  negationPrefix = function negationPrefix(
    condition: Readonly<DomainTypes.FilterCondition>,
  ): string {
    if (condition.negated) {
      return "!";
    }
    return "";
  },
  unitWidth = function unitWidth(unit: Readonly<FilterChipUnit>): number {
    const { condition } = unit,
      chip =
        valueWidth(`${negationPrefix(condition)}${condition.value}`) +
        CHIP_CHROME;
    if (unit.groupIndex > 0 && unit.index === 0) {
      return labelWidth(unit.label) + AND_GAP + chip;
    }
    if (unit.index > 0) {
      return labelWidth("or") + OR_GAP + chip;
    }
    return labelWidth(unit.label) + LABEL_GAP + chip;
  },
  unitsForGroup = function unitsForGroup(
    field: DomainTypes.FilterField,
    groupIndex: number,
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly FilterChipUnit[] {
    const label = tableFiltersModule.filterFieldLabel(field),
      units: FilterChipUnit[] = [];
    for (const [index, condition] of conditions.entries()) {
      units.push({ condition, field, groupIndex, index, label });
    }
    return units;
  },
  filterChipUnits = function filterChipUnits(
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly FilterChipUnit[] {
    const units: FilterChipUnit[] = [];
    let groupIndex = 0;
    for (const { field, items } of tableFiltersModule.groupConditions(
      conditions,
    )) {
      units.push(...unitsForGroup(field, groupIndex, items));
      groupIndex += 1;
    }
    return units;
  },
  computeFilterChipPlan = function computeFilterChipPlan(
    units: readonly FilterChipUnit[],
    availableWidth: number,
  ): ChipPlan {
    if (units.length === 0 || validWidth(availableWidth) === undefined) {
      return emptyPlan(units.length);
    }
    const widths = units.map((unit) => unitWidth(unit)),
      budget = availableWidth - CLEAR_ALL_WIDTH - LINE_SLACK,
      fitCount = fitChipCount(widths, budget);
    if (fullWidthOf(widths) <= budget) {
      return emptyPlan(units.length);
    }
    if (fitCount === undefined) {
      return { hiddenCount: units.length - 1, visibleCount: 1 };
    }
    return { hiddenCount: units.length - fitCount, visibleCount: fitCount };
  },
  chipBudgetFor = function chipBudgetFor(
    units: readonly FilterChipUnit[],
    inner: number,
    actions: number,
  ): ChipBudget {
    const inline = inner - FIELD_WIDTH - actions - RAIL_GAP * 2;
    if (inline <= 0 || computeFilterChipPlan(units, inline).hiddenCount > 0) {
      return { availableWidth: inner, ownLine: true };
    }
    return { availableWidth: inline, ownLine: false };
  },
  computeFilterChipBudget = function computeFilterChipBudget(options: {
    readonly actionsWidth?: number;
    readonly railWidth?: number;
    readonly units: readonly FilterChipUnit[];
  }): ChipBudget {
    const rail = validWidth(options.railWidth),
      actions = validWidth(options.actionsWidth);
    if (rail === undefined || actions === undefined) {
      return { availableWidth: undefined, ownLine: false };
    }
    return chipBudgetFor(options.units, rail - RAIL_PAD, actions);
  },
  tableFilterChipsModule = {
    computeFilterChipBudget,
    computeFilterChipPlan,
    filterChipUnits,
  };

export type { FilterChipUnit };
export default tableFilterChipsModule;
