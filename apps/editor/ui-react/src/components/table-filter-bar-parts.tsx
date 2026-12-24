import type { ComponentProps, JSX } from "react";
import FilterChipRow from "./table-filter-bar-chip-row";
import type TableFilterBarViewTypes from "./table-filter-bar-view-types";
import TagSuggestionDropdown from "./table-filter-bar-tag-suggestions";
import tableFilterBarStatusModule from "./table-filter-bar-status";

type TableFilterBarProperties =
  TableFilterBarViewTypes["TableFilterBarProperties"];
type FilterBarInputModel = TableFilterBarViewTypes["FilterBarInputModel"];
type FilterBarViewModel = TableFilterBarViewTypes["FilterBarViewModel"];

interface ModelProperties {
  readonly model: FilterBarViewModel;
  readonly properties: TableFilterBarProperties;
}

interface FilterModeAnnouncerProperties {
  readonly announcement: string;
}

interface FilterTagDropdownInnerProperties {
  readonly input: FilterBarInputModel;
  readonly popoverClassName: string;
}

type TagDropdownProperties = ComponentProps<typeof TagSuggestionDropdown>;
type ChipRowProperties = ComponentProps<typeof FilterChipRow>;

const { FilterEmptyHint } = tableFilterBarStatusModule,
  FilterModeAnnouncer = function FilterModeAnnouncer({
    announcement,
  }: FilterModeAnnouncerProperties): JSX.Element {
    return (
      <p
        aria-atomic="true"
        aria-live="polite"
        className="table-filter-mode-announcer"
      >
        {announcement}
      </p>
    );
  },
  tagDropdownProperties = function tagDropdownProperties(
    input: FilterBarInputModel,
    popoverClassName: string,
  ): TagDropdownProperties {
    return {
      onHighlight: input.state.setTagSuggestionIndex,
      onPick: input.basicActions.pickTagSuggestion,
      popoverClassName,
      scrollOptionIntoView: input.tagState.tagNavigation.scrollOptionIntoView,
      tagMatches: input.state.tagMatches,
      tagSuggestionIndex: input.state.tagSuggestionIndex,
      tagSuggestionListRef: input.state.tagSuggestionListRef,
      trimmedTagDraft: input.tagState.trimmedTagDraft,
      visibleTagSuggestionPosition: input.tagState.visibleTagSuggestionPosition,
    };
  },
  FilterTagDropdownInner = function FilterTagDropdownInner({
    input,
    popoverClassName,
  }: FilterTagDropdownInnerProperties): JSX.Element | undefined {
    if (!input.tagState.tagListVisible) {
      return undefined;
    }
    return (
      <TagSuggestionDropdown
        {...tagDropdownProperties(input, popoverClassName)}
      />
    );
  },
  FilterTagDropdown = function FilterTagDropdown({
    model,
    properties,
  }: ModelProperties): JSX.Element | undefined {
    return (
      <FilterTagDropdownInner
        input={model.input}
        popoverClassName={properties.popoverClassName ?? ""}
      />
    );
  },
  chipRowProperties = function chipRowProperties(
    model: FilterBarViewModel,
    popoverClassName: string,
  ): ChipRowProperties {
    return {
      clearAllFilters: model.actions.clearAllFilters,
      hiddenChipUnits: model.chipPlanState.hiddenChipUnits,
      popoverClassName,
      renderChipUnit: model.actions.renderChipUnit,
      visibleChipUnits: model.chipPlanState.visibleChipUnits,
    };
  },
  FilterBottomSection = function FilterBottomSection({
    model,
    properties,
  }: ModelProperties): JSX.Element {
    if (model.chipUnitsState.chipUnits.length === 0) {
      return <FilterEmptyHint commitMode={model.input.state.commitMode} />;
    }
    return (
      <FilterChipRow
        {...chipRowProperties(model, properties.popoverClassName ?? "")}
      />
    );
  },
  tableFilterBarPartsModule = {
    FilterBottomSection,
    FilterModeAnnouncer,
    FilterTagDropdown,
  };

export default tableFilterBarPartsModule;
