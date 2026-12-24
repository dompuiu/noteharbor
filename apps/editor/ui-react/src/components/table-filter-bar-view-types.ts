import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type TableFilterBarTypes from "./table-filter-bar.types";
import type tableFilterBarHelpersModule from "./table-filter-bar-helpers";
import type tableFilterBarStatusModule from "./table-filter-bar-status";

type ConditionsUpdater = TableFilterBarTypes["conditionsUpdater"];
type FilterBarState = TableFilterBarTypes["filterBarState"];
type FilterBarBasicActions = TableFilterBarTypes["filterBarBasicActions"];
type FilterChipUnit = TableFilterBarTypes["filterChipUnit"];
type FilterBarModeView = ReturnType<
  typeof tableFilterBarStatusModule.resolveModeView
>;
type TagNavigation = TableFilterBarTypes["tagNavigation"];
type TagSuggestionPosition = TableFilterBarTypes["tagSuggestionPosition"];

interface FilterBarTagState {
  readonly tagListVisible: boolean;
  readonly tagNavigation: TagNavigation;
  readonly trimmedTagDraft: string;
  readonly visibleTagSuggestionPosition: TagSuggestionPosition | undefined;
}

interface ChipUnitsState {
  readonly chipUnits: readonly FilterChipUnit[];
}

interface ChipPlanState {
  readonly hiddenChipUnits: readonly FilterChipUnit[];
  readonly visibleChipUnits: readonly FilterChipUnit[];
}

interface TableFilterBarProperties {
  readonly availableWidth?: number;
  readonly chipUnits?: readonly FilterChipUnit[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly defaultField?: DomainTypes.FilterField;
  readonly hasRows: boolean;
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly onEscape?: () => void;
  readonly onFirstRow?: () => void;
  readonly popoverClassName?: string;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly tagNames: readonly string[];
}

interface FilterBarCore {
  readonly basicActions: FilterBarBasicActions;
  readonly defaultField: DomainTypes.FilterField;
  readonly state: FilterBarState;
}

interface FilterBarInputModel {
  readonly ariaAutocomplete: ReturnType<
    typeof tableFilterBarHelpersModule.resolveAriaAutocomplete
  >;
  readonly ariaControls: string | undefined;
  readonly basicActions: FilterBarBasicActions;
  readonly inputBlurHandler: ReturnType<
    typeof tableFilterBarHelpersModule.resolveInputBlur
  >;
  readonly modeView: FilterBarModeView;
  readonly placeholder: string;
  readonly state: FilterBarState;
  readonly tagState: FilterBarTagState;
}

interface FilterBarActions {
  readonly clearAllFilters: () => void;
  readonly handleSearchKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly renderChipUnit: (chip: FilterChipUnit) => JSX.Element;
}

interface FilterBarChipStates {
  readonly plan: ChipPlanState;
  readonly units: ChipUnitsState;
}

interface FilterBarViewModel {
  readonly actions: FilterBarActions;
  readonly chipPlanState: ChipPlanState;
  readonly chipUnitsState: ChipUnitsState;
  readonly input: FilterBarInputModel;
}

interface FilterBarViewEffectContext {
  readonly core: FilterBarCore;
  readonly input: FilterBarInputModel;
  readonly reference: LockedForwardedReference<
    TableFilterBarTypes["tableFilterBarHandle"]
  >;
}

export default interface TableFilterBarViewTypes {
  readonly TableFilterBarProperties: TableFilterBarProperties;
  readonly FilterBarCore: FilterBarCore;
  readonly FilterBarInputModel: FilterBarInputModel;
  readonly FilterBarActions: FilterBarActions;
  readonly FilterBarChipStates: FilterBarChipStates;
  readonly FilterBarViewModel: FilterBarViewModel;
  readonly FilterBarViewEffectContext: FilterBarViewEffectContext;
}
