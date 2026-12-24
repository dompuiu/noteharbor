import type { JSX } from "react";
import type TableFilterBarTypes from "./table-filter-bar.types";
import type TableFilterBarViewTypes from "./table-filter-bar-view-types";
import createFilterBarActions from "./table-filter-bar-actions";
import listboxChromeModule from "../lib/listbox-chrome";
import tableFilterBarChipHooksModule from "./table-filter-bar-chip-hooks";
import tableFilterBarEffectsModule from "./table-filter-bar-effects";
import tableFilterBarHelpersModule from "./table-filter-bar-helpers";
import tableFilterBarPartsModule from "./table-filter-bar-parts";
import tableFilterBarSearchPartsModule from "./table-filter-bar-search-parts";
import tableFilterBarStateModule from "./table-filter-bar-state";
import tableFilterBarStatusModule from "./table-filter-bar-status";
import tableFilterBarTagState from "./table-filter-bar-tag-state";
import tableFiltersModule from "../lib/table-filters";

type TableFilterBarProperties =
  TableFilterBarViewTypes["TableFilterBarProperties"];
type FilterBarCore = TableFilterBarViewTypes["FilterBarCore"];
type FilterBarInputModel = TableFilterBarViewTypes["FilterBarInputModel"];
type FilterBarActions = TableFilterBarViewTypes["FilterBarActions"];
type FilterBarChipStates = TableFilterBarViewTypes["FilterBarChipStates"];
type FilterBarViewModel = TableFilterBarViewTypes["FilterBarViewModel"];
type FilterBarViewEffectContext =
  TableFilterBarViewTypes["FilterBarViewEffectContext"];
type TableFilterBarHandle = TableFilterBarTypes["tableFilterBarHandle"];

const { FilterBottomSection, FilterModeAnnouncer, FilterTagDropdown } =
    tableFilterBarPartsModule,
  { FilterSearchRow } = tableFilterBarSearchPartsModule,
  { resolveAriaAutocomplete, resolveInputBlur } = tableFilterBarHelpersModule,
  { createFilterBarBasicActions, useFilterBarState } =
    tableFilterBarStateModule,
  { guardVisibleFilterField, useFilterBarEffects } =
    tableFilterBarEffectsModule,
  { useFilterBarChipPlan, useFilterBarChipUnits } =
    tableFilterBarChipHooksModule,
  { ariaControlsFor } = listboxChromeModule,
  { defaultFilterField, filterPlaceholderFor } = tableFiltersModule,
  useFilterBarTagModel = tableFilterBarTagState,
  { resolveModeView } = tableFilterBarStatusModule,
  useFilterBarTagStateFor = function useFilterBarTagStateFor(
    core: FilterBarCore,
  ): ReturnType<typeof useFilterBarTagModel> {
    return useFilterBarTagModel({
      actions: core.basicActions,
      state: core.state,
    });
  },
  useFilterBarCore = function useFilterBarCore(
    properties: TableFilterBarProperties,
  ): FilterBarCore {
    const defaultField = properties.defaultField ?? defaultFilterField,
      state = useFilterBarState({
        defaultField,
        tagNames: properties.tagNames,
      }),
      basicActions = createFilterBarBasicActions({
        onConditionsChange: properties.onConditionsChange,
        state,
      });
    return { basicActions, defaultField, state };
  },
  filterBarAria = function filterBarAria(
    core: FilterBarCore,
    tagState: ReturnType<typeof useFilterBarTagModel>,
  ): {
    readonly ariaAutocomplete: FilterBarInputModel["ariaAutocomplete"];
    readonly ariaControls: string | undefined;
  } {
    return {
      ariaAutocomplete: resolveAriaAutocomplete(core.state.filterField),
      ariaControls: ariaControlsFor(
        tagState.tagListVisible,
        "table-filter-tag-suggestions",
      ),
    };
  },
  filterBarModeView = function filterBarModeView(
    core: FilterBarCore,
  ): FilterBarInputModel["modeView"] {
    return resolveModeView({
      commitMode: core.state.commitMode,
      toggleCommitMode: core.basicActions.toggleCommitMode,
    });
  },
  useFilterBarInputModel = function useFilterBarInputModel(
    core: FilterBarCore,
  ): FilterBarInputModel {
    const tagState = useFilterBarTagStateFor(core),
      modeView = filterBarModeView(core);
    return {
      ...filterBarAria(core, tagState),
      basicActions: core.basicActions,
      inputBlurHandler: resolveInputBlur(
        core.state.filterField,
        core.basicActions.closeTagSuggestions,
      ),
      modeView,
      placeholder: filterPlaceholderFor(core.state.filterField),
      state: core.state,
      tagState,
    };
  },
  useFilterBarChipStates = function useFilterBarChipStates(
    properties: TableFilterBarProperties,
  ): FilterBarChipStates {
    const units = useFilterBarChipUnits({
        chipUnits: properties.chipUnits,
        conditions: properties.conditions,
      }),
      plan = useFilterBarChipPlan({
        availableWidth: properties.availableWidth,
        chipUnits: units.chipUnits,
      });
    return { plan, units };
  },
  useFilterBarActions = function useFilterBarActions(
    properties: TableFilterBarProperties,
    core: FilterBarCore,
    input: FilterBarInputModel,
  ): FilterBarActions {
    return createFilterBarActions({
      basicActions: core.basicActions,
      hasRows: properties.hasRows,
      onConditionsChange: properties.onConditionsChange,
      onEscape: properties.onEscape,
      onFirstRow: properties.onFirstRow,
      state: core.state,
      tagNavigation: input.tagState.tagNavigation,
    });
  },
  useFilterBarViewEffects = function useFilterBarViewEffects(
    properties: TableFilterBarProperties,
    context: FilterBarViewEffectContext,
  ): void {
    useFilterBarEffects({
      defaultField: context.core.defaultField,
      ref: context.reference,
      state: context.core.state,
      tagListVisible: context.input.tagState.tagListVisible,
    });
    guardVisibleFilterField({
      defaultField: context.core.defaultField,
      searchColumns: properties.searchColumns,
      state: context.core.state,
    });
  },
  useFilterBarViewModel = function useFilterBarViewModel(
    properties: TableFilterBarProperties,
    reference: LockedForwardedReference<TableFilterBarHandle>,
  ): FilterBarViewModel {
    const core = useFilterBarCore(properties),
      input = useFilterBarInputModel(core),
      chips = useFilterBarChipStates(properties),
      actions = useFilterBarActions(properties, core, input);
    useFilterBarViewEffects(properties, { core, input, reference });
    return {
      actions,
      chipPlanState: chips.plan,
      chipUnitsState: chips.units,
      input,
    };
  },
  TableFilterBarRender = function TableFilterBarRender(
    properties: TableFilterBarProperties,
    reference: LockedForwardedReference<TableFilterBarHandle>,
  ): JSX.Element {
    const model = useFilterBarViewModel(properties, reference);
    return (
      <>
        <FilterSearchRow model={model} properties={properties} />
        <FilterModeAnnouncer
          announcement={model.input.state.modeAnnouncement}
        />
        <FilterTagDropdown model={model} properties={properties} />
        <FilterBottomSection model={model} properties={properties} />
      </>
    );
  },
  tableFilterBarViewModule = {
    TableFilterBarRender,
  };

export default tableFilterBarViewModule;
