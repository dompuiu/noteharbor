import AnchoredPopover from "./anchored-popover";
import type { JSX } from "react";
import type TableFilterBarTypes from "./table-filter-bar.types";
import tableFilterBarHelpersModule from "./table-filter-bar-helpers";

type FilterChipUnit = TableFilterBarTypes["filterChipUnit"];

interface FilterChipRowProperties {
  readonly clearAllFilters: () => void;
  readonly hiddenChipUnits: readonly FilterChipUnit[];
  readonly popoverClassName: string;
  readonly renderChipUnit: (chip: FilterChipUnit) => LockedReactNode;
  readonly visibleChipUnits: readonly FilterChipUnit[];
}

interface FilterHiddenChipsPopoverProperties {
  readonly hiddenChipUnits: readonly FilterChipUnit[];
  readonly popoverClassName: string;
  readonly renderChipUnit: (chip: FilterChipUnit) => LockedReactNode;
}

const {
    moreFilterCountSuffix,
    moreFilterOpenClassName,
    popoverExtraClassName,
  } = tableFilterBarHelpersModule,
  FilterHiddenChipsPopover = function FilterHiddenChipsPopover({
    hiddenChipUnits,
    popoverClassName,
    renderChipUnit,
  }: FilterHiddenChipsPopoverProperties): JSX.Element {
    return (
      <AnchoredPopover
        panelClass={`table-filter-chips--popover${popoverExtraClassName(popoverClassName)}`}
        initialFocus={(panel) =>
          panel.querySelector("button:not([disabled])") ?? undefined
        }
        panelLabel="More filters"
        renderTrigger={({ open, triggerProps }) => {
          const suffix = moreFilterCountSuffix(hiddenChipUnits.length);
          return (
            <button
              {...triggerProps}
              aria-label={`+${hiddenChipUnits.length} more filter${suffix}`}
              className={`table-filter-more${moreFilterOpenClassName(open)}`}
              title={`Show the other ${hiddenChipUnits.length} filter${suffix}`}
              type="button"
            >
              +{hiddenChipUnits.length}
            </button>
          );
        }}
      >
        {hiddenChipUnits.map((unit) => renderChipUnit(unit))}
      </AnchoredPopover>
    );
  },
  FilterChipRow = function FilterChipRow({
    clearAllFilters,
    hiddenChipUnits,
    popoverClassName,
    renderChipUnit,
    visibleChipUnits,
  }: FilterChipRowProperties): JSX.Element {
    return (
      <div className="table-filter-chips">
        {visibleChipUnits.map((unit) => renderChipUnit(unit))}
        {hiddenChipUnits.length > 0 && (
          <FilterHiddenChipsPopover
            hiddenChipUnits={hiddenChipUnits}
            popoverClassName={popoverClassName}
            renderChipUnit={renderChipUnit}
          />
        )}
        <button
          className="table-filter-clear-all"
          onClick={clearAllFilters}
          type="button"
        >
          Clear all
        </button>
      </div>
    );
  };

export default FilterChipRow;
