import type { ComponentProps, JSX } from "react";
import FilterFieldMenu from "./filter-field-menu";
import type TableFilterBarViewTypes from "./table-filter-bar-view-types";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import tableColumnsModule from "../lib/table-columns";
import tableFilterBarHelpersModule from "./table-filter-bar-helpers";
import tableFilterBarStatusModule from "./table-filter-bar-status";
import tableFiltersModule from "../lib/table-filters";

type TableFilterBarProperties =
  TableFilterBarViewTypes["TableFilterBarProperties"];
type FilterBarInputModel = TableFilterBarViewTypes["FilterBarInputModel"];
type FilterBarViewModel = TableFilterBarViewTypes["FilterBarViewModel"];

interface ModelProperties {
  readonly model: FilterBarViewModel;
  readonly properties: TableFilterBarProperties;
}

interface FilterFieldSelectProperties {
  readonly input: FilterBarInputModel;
  readonly popoverClassName: string;
  readonly properties: TableFilterBarProperties;
}

interface FilterSearchInputProperties {
  readonly actions: FilterBarViewModel["actions"];
  readonly input: FilterBarInputModel;
}

interface FilterTagsToggleProperties {
  readonly input: FilterBarInputModel;
}

interface FilterSearchFrameProperties {
  readonly actions: FilterBarViewModel["actions"];
  readonly children: LockedReactNode;
  readonly input: FilterBarInputModel;
  readonly popoverClassName: string;
  readonly properties: TableFilterBarProperties;
}

type FieldMenuOptions = ComponentProps<typeof FilterFieldMenu>["options"];
type SearchInputAttributes = Omit<
  ComponentProps<"input">,
  "children" | "className"
>;
type ModeStatusProperties = ComponentProps<
  typeof tableFilterBarStatusModule.FilterModeStatus
>;

const { asFilterField } = tableFilterBarHelpersModule,
  { FilterModeStatus, TableSearchIcon } = tableFilterBarStatusModule,
  { tagsColumnKey } = tableColumnsModule,
  { filterFieldLabel } = tableFiltersModule,
  createInputReferenceSetter = function createInputReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): (element: LockedHTMLInputElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  createFieldReferenceSetter = function createFieldReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  filterFieldMenuOptions = function filterFieldMenuOptions(
    properties: TableFilterBarProperties,
  ): FieldMenuOptions {
    return [
      { key: "all", label: filterFieldLabel("all") },
      ...properties.searchColumns.map((column) => {
        const returnValue = {
          key: column.key,
          label: filterFieldLabel(asFilterField(column.key)),
        };
        return returnValue;
      }),
    ];
  },
  createFieldChangeHandler = function createFieldChangeHandler(
    input: FilterBarInputModel,
  ): (field: string) => void {
    return (field): void => {
      input.state.setFilterField(asFilterField(field));
      input.state.searchInputRef.current?.focus();
    };
  },
  FilterFieldSelect = function FilterFieldSelect({
    input,
    popoverClassName,
    properties,
  }: FilterFieldSelectProperties): JSX.Element {
    return (
      <FilterFieldMenu
        onChange={createFieldChangeHandler(input)}
        options={filterFieldMenuOptions(properties)}
        popoverClassName={popoverClassName}
        value={input.state.filterField}
      />
    );
  },
  createFilterDraftChangeHandler = function createFilterDraftChangeHandler(
    input: FilterBarInputModel,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      input.state.setFilterDraft(event.target.value);
      input.state.setRangeRefused(false);
      if (input.state.filterField === tagsColumnKey) {
        input.basicActions.openTagSuggestions();
      }
    };
  },
  searchInputAttributes = function searchInputAttributes(
    input: FilterBarInputModel,
    actions: FilterBarViewModel["actions"],
  ): SearchInputAttributes {
    return {
      "aria-autocomplete": input.ariaAutocomplete,
      "aria-controls": input.ariaControls,
      "aria-label": `Filter ${filterFieldLabel(input.state.filterField)}`,
      autoComplete: "off",
      id: input.state.filterInputId,
      name: "filter",
      onBlur: input.inputBlurHandler,
      onChange: createFilterDraftChangeHandler(input),
      onKeyDown: actions.handleSearchKeyDown,
      placeholder: input.placeholder,
      ref: createInputReferenceSetter(input.state.searchInputRef),
      type: "search",
      value: input.state.filterDraft,
    };
  },
  FilterSearchInput = function FilterSearchInput({
    actions,
    input,
  }: FilterSearchInputProperties): JSX.Element {
    return (
      <input
        {...searchInputAttributes(input, actions)}
        className="table-search-input"
      />
    );
  },
  createTagsToggleClickHandler = function createTagsToggleClickHandler(
    input: FilterBarInputModel,
  ): () => void {
    return (): void => {
      if (input.state.tagSuggestionOpen) {
        input.basicActions.closeTagSuggestions();
      } else {
        input.basicActions.openTagSuggestions();
      }
      input.state.searchInputRef.current?.focus();
    };
  },
  FilterTagsToggle = function FilterTagsToggle({
    input,
  }: FilterTagsToggleProperties): JSX.Element | undefined {
    if (input.state.filterField !== tagsColumnKey) {
      return undefined;
    }
    return (
      <TagSuggestionsToggle
        extraClass="table-filter-tags-toggle"
        controlsId="table-filter-tag-suggestions"
        expanded={input.tagState.tagListVisible}
        onClick={createTagsToggleClickHandler(input)}
        strokeWidth={2.4}
      />
    );
  },
  filterModeStatusProperties = function filterModeStatusProperties(
    input: FilterBarInputModel,
  ): ModeStatusProperties {
    return {
      commitMode: input.state.commitMode,
      filterDraft: input.state.filterDraft,
      modeView: input.modeView,
      rangeRefused: input.state.rangeRefused,
    };
  },
  filterFieldSelectProperties = function filterFieldSelectProperties(
    properties: FilterSearchFrameProperties,
  ): FilterFieldSelectProperties {
    return {
      input: properties.input,
      popoverClassName: properties.popoverClassName,
      properties: properties.properties,
    };
  },
  FilterSearchFrame = function FilterSearchFrame(
    properties: FilterSearchFrameProperties,
  ): JSX.Element {
    return (
      <div
        className="table-search table-search--scoped"
        ref={createFieldReferenceSetter(properties.input.state.fieldRef)}
      >
        <TableSearchIcon />
        <FilterFieldSelect {...filterFieldSelectProperties(properties)} />
        <span aria-hidden="true" className="table-search-divider" />
        <FilterSearchInput
          actions={properties.actions}
          input={properties.input}
        />
        <FilterTagsToggle input={properties.input} />
        {properties.children}
      </div>
    );
  },
  FilterSearchRow = function FilterSearchRow({
    model,
    properties,
  }: ModelProperties): JSX.Element {
    return (
      <FilterSearchFrame
        actions={model.actions}
        input={model.input}
        popoverClassName={properties.popoverClassName ?? ""}
        properties={properties}
      >
        <FilterModeStatus {...filterModeStatusProperties(model.input)} />
      </FilterSearchFrame>
    );
  },
  tableFilterBarSearchPartsModule = {
    FilterSearchRow,
  };

export default tableFilterBarSearchPartsModule;
