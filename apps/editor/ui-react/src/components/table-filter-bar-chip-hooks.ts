import type DomainTypes from "../types/domain";
import type TableFilterBarTypes from "./table-filter-bar.types";
import tableFilterChipsModule from "../lib/table-filter-chips";
import { useMemo } from "react";

type FilterChipUnit = TableFilterBarTypes["filterChipUnit"];

interface UseFilterBarChipUnitsOptions {
  readonly chipUnits: readonly FilterChipUnit[] | undefined;
  readonly conditions: readonly DomainTypes.FilterCondition[];
}

interface UseFilterBarChipPlanOptions {
  readonly availableWidth: number | undefined;
  readonly chipUnits: readonly FilterChipUnit[];
}

const { computeFilterChipPlan, filterChipUnits } = tableFilterChipsModule,
  useFilterBarChipUnits = function useFilterBarChipUnits({
    chipUnits: chipUnitsProperty,
    conditions,
  }: UseFilterBarChipUnitsOptions): { chipUnits: readonly FilterChipUnit[] } {
    // The chips are one line. Each unit is one connector (or field label) plus
    // Its chip, in table order. The Table screen hands the list down so the row
    // It plans and the row it paints are the same list; a caller without a rail
    // (the showcase picker) builds its own.
    const chipUnits = useMemo<readonly FilterChipUnit[]>(
      () => chipUnitsProperty ?? filterChipUnits(conditions),
      [chipUnitsProperty, conditions],
    );

    return { chipUnits };
  },
  useFilterBarChipPlan = function useFilterBarChipPlan({
    availableWidth,
    chipUnits,
  }: UseFilterBarChipPlanOptions): {
    hiddenChipUnits: FilterChipUnit[];
    visibleChipUnits: FilterChipUnit[];
  } {
    const chipPlan = useMemo(
        () => computeFilterChipPlan(chipUnits, availableWidth ?? 0),
        [availableWidth, chipUnits],
      ),
      visibleChipUnits = chipUnits.slice(0, chipPlan.visibleCount),
      hiddenChipUnits = chipUnits.slice(chipPlan.visibleCount);

    return { hiddenChipUnits, visibleChipUnits };
  },
  tableFilterBarChipHooksModule = {
    useFilterBarChipPlan,
    useFilterBarChipUnits,
  };

export default tableFilterBarChipHooksModule;
