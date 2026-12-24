import AnchoredPopover from "./anchored-popover";
import type AnchoredPopoverTypes from "./anchored-popover.types";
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

interface MoreFiltersTriggerProperties {
  readonly count: number;
  readonly renderArguments: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"];
}

interface FilterClearButtonProperties {
  readonly onClick: () => void;
}

const {
    moreFilterCountSuffix,
    moreFilterOpenClassName,
    popoverExtraClassName,
  } = tableFilterBarHelpersModule,
  MoreFiltersTrigger = function MoreFiltersTrigger({
    count,
    renderArguments,
  }: MoreFiltersTriggerProperties): JSX.Element {
    const suffix = moreFilterCountSuffix(count);
    return (
      <button
        {...renderArguments.triggerProps}
        aria-label={`+${count} more filter${suffix}`}
        className={`table-filter-more${moreFilterOpenClassName(renderArguments.open)}`}
        title={`Show the other ${count} filter${suffix}`}
        type="button"
      >
        +{count}
      </button>
    );
  },
  createMoreFiltersTriggerRenderer = function createMoreFiltersTriggerRenderer(
    count: number,
  ) {
    return function renderMoreFiltersTrigger(
      renderArguments: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"],
    ): JSX.Element {
      return (
        <MoreFiltersTrigger count={count} renderArguments={renderArguments} />
      );
    };
  },
  moreFiltersInitialFocus = function moreFiltersInitialFocus(
    panel: LockedHTMLElement,
  ): LockedElement | undefined {
    return panel.querySelector("button:not([disabled])") ?? undefined;
  },
  FilterHiddenChipsPopover = function FilterHiddenChipsPopover(
    properties: FilterHiddenChipsPopoverProperties,
  ): JSX.Element {
    return (
      <AnchoredPopover
        panelClass={`table-filter-chips--popover${popoverExtraClassName(properties.popoverClassName)}`}
        initialFocus={moreFiltersInitialFocus}
        panelLabel="More filters"
        renderTrigger={createMoreFiltersTriggerRenderer(
          properties.hiddenChipUnits.length,
        )}
      >
        {properties.hiddenChipUnits.map((unit) =>
          properties.renderChipUnit(unit),
        )}
      </AnchoredPopover>
    );
  },
  FilterClearButton = function FilterClearButton({
    onClick,
  }: FilterClearButtonProperties): JSX.Element {
    return (
      <button
        className="table-filter-clear-all"
        onClick={onClick}
        type="button"
      >
        Clear all
      </button>
    );
  },
  FilterChipRow = function FilterChipRow(
    properties: FilterChipRowProperties,
  ): JSX.Element {
    return (
      <div className="table-filter-chips">
        {properties.visibleChipUnits.map((unit) =>
          properties.renderChipUnit(unit),
        )}
        {properties.hiddenChipUnits.length > 0 && (
          <FilterHiddenChipsPopover
            hiddenChipUnits={properties.hiddenChipUnits}
            popoverClassName={properties.popoverClassName}
            renderChipUnit={properties.renderChipUnit}
          />
        )}
        <FilterClearButton onClick={properties.clearAllFilters} />
      </div>
    );
  };

export default FilterChipRow;
