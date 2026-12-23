import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import tableFiltersModule from "./table-filters";

// The conditions as the chip line reads them: one unit per chip, in table
// Order, carrying the connector it follows ("and" for a new field, "or" for
// The next value of the same one). The rail and the budget plan the same list,
// So the count a `+N` promises can never drift from the chips on the line.
const { filterFieldLabel, groupConditions } = tableFiltersModule,
  chipTextMeasureContexts = new Map<
    string,
    CanvasRenderingContext2D | undefined
  >(),
  chipWidthCache = new Map<string, number>(),
  measurementCacheLimit = 500,
  valueProbeClass = "table-filter-chip-value",
  labelProbeClass = "table-filter-facet-label",
  moreProbeClass = "table-filter-more",
  valueProbeCharWidth = 6.8,
  labelProbeCharWidth = 6.2,
  moreProbeCharWidth = 7,
  moreBadgeChromeWidth = 14,
  // Horizontal cost beyond the text itself: the chip's 2px border, its 1px
  // Right padding, the 1px gap before the cross, the value button's 9px of
  // Padding and the 17px cross. The connectors' costs are their own paddings
  // Plus the unit's 5px gap; a label keeps its 1px margin too.
  chipChromeWidth = 30,
  labelGap = 6,
  orGap = 11,
  andGap = 21,
  unitGap = 4,
  // Clear all is a fixed word at the line's end; reserving it keeps the plan
  // From letting the last chip sit under the control.
  clearAllReserve = 70,
  // Text is measured on a canvas, so the line it is planned into has to be a
  // Few pixels generously wrong before it is exactly wrong.
  lineSafety = 6,
  // The chips share the filter field's line only while every condition fits
  // Beside it. As soon as the plan would need a `+N` count there, the chips take
  // A row of their own, where the count is only used if even the full row cannot
  // Hold them. A lone condition never needs a count, so it stays on the line and
  // Truncates. These are the rail's fixed costs: its 10px paddings, the 12px gap
  // Between the field, the chips and the trailing controls, and the field's
  // Width. The rail's grid gives the field its full 400px whenever the line has
  // That much, whatever the chips would like, so reserving the basis is exact
  // Rather than cautious.
  railChipPadding = 20,
  railChipGap = 12,
  filterFieldWidth = 400,
  createProbeElement = function createProbeElement(
    elementClass: string,
  ): HTMLSpanElement {
    const probe = document.createElement("span");

    probe.setAttribute("class", elementClass);
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    probe.style.pointerEvents = "none";
    probe.textContent = "x";
    return probe;
  },
  probeCanvasContext = function probeCanvasContext(
    probe: LockedHTMLSpanElement,
  ): CanvasRenderingContext2D | undefined {
    const canvasContext = document.createElement("canvas").getContext("2d");

    if (!canvasContext) {
      return undefined;
    }

    {
      const computed = getComputedStyle(domTypeGuards.requireElement(probe));

      canvasContext.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;
      return canvasContext;
    }
  },
  createMeasureContext = function createMeasureContext(
    elementClass: string,
  ): CanvasRenderingContext2D | undefined {
    if (typeof document === "undefined") {
      return undefined;
    }

    const probe = createProbeElement(elementClass);

    document.body.append(probe);

    {
      const context = probeCanvasContext(probe);

      probe.remove();
      return context;
    }
  },
  measureContextFor = function measureContextFor(
    elementClass: string,
  ): CanvasRenderingContext2D | undefined {
    const existing = chipTextMeasureContexts.get(elementClass);

    if (existing !== undefined) {
      return existing;
    }

    {
      const context = createMeasureContext(elementClass);

      chipTextMeasureContexts.set(elementClass, context);
      return context;
    }
  },
  measureTextWidth = function measureTextWidth(
    context: TextMeasureContext | undefined,
    text: string,
    fallbackCharWidth: number,
  ): number {
    if (context) {
      return Math.ceil(context.measureText(text).width);
    }
    return Math.ceil(text.length * fallbackCharWidth);
  },
  storeChipWidth = function storeChipWidth(
    cacheKey: string,
    width: number,
  ): void {
    if (chipWidthCache.size >= measurementCacheLimit) {
      chipWidthCache.clear();
    }
    chipWidthCache.set(cacheKey, width);
  },
  measureWithProbe = function measureWithProbe(
    elementClass: string,
    text: string,
    fallbackCharWidth: number,
  ): number {
    const cacheKey = `${elementClass}:${text}`,
      cached = chipWidthCache.get(cacheKey);

    if (cached !== undefined) {
      return cached;
    }

    {
      const context = measureContextFor(elementClass),
        width = measureTextWidth(context, text, fallbackCharWidth);

      storeChipWidth(cacheKey, width);
      return width;
    }
  },
  measureValue = function measureValue(text: string): number {
    return measureWithProbe(valueProbeClass, text, valueProbeCharWidth);
  },
  measureLabel = function measureLabel(text: string): number {
    return measureWithProbe(labelProbeClass, text, labelProbeCharWidth);
  },
  measureMore = function measureMore(text: string): number {
    // The count badge's own 6px paddings and 2px border on each side.
    return (
      measureWithProbe(moreProbeClass, text, moreProbeCharWidth) +
      moreBadgeChromeWidth
    );
  },
  chipWidth = function chipWidth(unit: FilterChipUnit): number {
    let text = "";

    if (unit.condition.negated) {
      text = "!";
    }
    const value = `${text}${unit.condition.value}`;

    return measureValue(value) + chipChromeWidth;
  },
  unitWidth = function unitWidth(unit: FilterChipUnit): number {
    if (unit.groupIndex > 0 && unit.index === 0) {
      return measureLabel(unit.label) + andGap + chipWidth(unit);
    }

    if (unit.index > 0) {
      return measureLabel("or") + orGap + chipWidth(unit);
    }

    return measureLabel(unit.label) + labelGap + chipWidth(unit);
  },
  positiveWidth = function positiveWidth(
    width: number | undefined,
  ): number | undefined {
    if (width === undefined || !Number.isFinite(width) || width <= 0) {
      return undefined;
    }
    return width;
  },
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

interface FilterChipUnit {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.FilterField;
  readonly groupIndex: number;
  readonly index: number;
  readonly label: string;
}

interface TextMeasureContext {
  readonly measureText: (text: string) => { readonly width: number };
}

export default tableFilterChipsModule;
