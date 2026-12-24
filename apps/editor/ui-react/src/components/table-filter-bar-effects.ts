import { useImperativeHandle, useState } from "react";
import type DomainTypes from "../types/domain";
import type TableFilterBarTypes from "./table-filter-bar.types";
import tableColumnsModule from "../lib/table-columns";
import tableFilterBarSuggestionEffectsModule from "./table-filter-bar-suggestion-effects";

type FilterBarState = TableFilterBarTypes["filterBarState"];
type TableFilterBarHandle = TableFilterBarTypes["tableFilterBarHandle"];

interface FilterBarEffectsOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly ref: LockedForwardedReference<TableFilterBarHandle>;
  readonly state: FilterBarState;
  readonly tagListVisible: boolean;
}

interface GuardVisibleFilterFieldOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly state: FilterBarState;
}

interface UseFilterBarReferenceHandleOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly ref: LockedForwardedReference<TableFilterBarHandle>;
  readonly state: FilterBarState;
}

interface UseResetTagSuggestionsOptions {
  readonly filterField: DomainTypes.FilterField;
  readonly setTagSuggestionIndex: FilterBarState["setTagSuggestionIndex"];
  readonly setTagSuggestionOpen: FilterBarState["setTagSuggestionOpen"];
}

const { tagsColumnKey } = tableColumnsModule,
  { useTagSuggestionEffects } = tableFilterBarSuggestionEffectsModule,
  createHandleReset = function createHandleReset(
    state: FilterBarState,
    defaultField: DomainTypes.FilterField,
  ): () => void {
    return (): void => {
      state.setFilterDraft("");
      state.setRangeRefused(false);
      state.setEditingConditionId(undefined);
      state.setConditionDraft("");
      state.setFilterField(defaultField);
      state.setTagSuggestionOpen(false);
      state.setTagSuggestionIndex(-1);
    };
  },
  filterBarHandleMethods = function filterBarHandleMethods(
    state: FilterBarState,
    defaultField: DomainTypes.FilterField,
  ): TableFilterBarHandle {
    return {
      focus(): void {
        state.searchInputRef.current?.focus();
      },
      reset: createHandleReset(state, defaultField),
    };
  },
  useFilterBarReferenceHandle = function useFilterBarReferenceHandle({
    defaultField,
    ref,
    state,
  }: UseFilterBarReferenceHandleOptions): void {
    useImperativeHandle(ref, () => filterBarHandleMethods(state, defaultField));
  },
  useResetTagSuggestionsOnFieldChange =
    function useResetTagSuggestionsOnFieldChange({
      filterField,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
    }: UseResetTagSuggestionsOptions): void {
      const [previousFilterField, setPreviousFilterField] =
        useState(filterField);
      if (previousFilterField === filterField) {
        return;
      }
      setPreviousFilterField(filterField);
      if (filterField === tagsColumnKey) {
        return;
      }
      setTagSuggestionOpen(false);
      setTagSuggestionIndex(-1);
    },
  useFilterBarEffects = function useFilterBarEffects({
    defaultField,
    ref,
    state,
    tagListVisible,
  }: FilterBarEffectsOptions): void {
    useFilterBarReferenceHandle({ defaultField, ref, state });
    useTagSuggestionEffects(state, tagListVisible);
    useResetTagSuggestionsOnFieldChange({
      filterField: state.filterField,
      setTagSuggestionIndex: state.setTagSuggestionIndex,
      setTagSuggestionOpen: state.setTagSuggestionOpen,
    });
  },
  guardVisibleFilterField = function guardVisibleFilterField({
    defaultField,
    searchColumns,
    state,
  }: GuardVisibleFilterFieldOptions): void {
    // A hidden column falls back to the default field instead of filtering.
    const visibleFieldKeys = searchColumns
      .map((column) => column.key)
      .join(",");
    if (
      state.filterField !== "all" &&
      state.filterField !== defaultField &&
      !visibleFieldKeys.split(",").includes(state.filterField)
    ) {
      state.setFilterField(defaultField);
    }
  },
  tableFilterBarEffectsModule = {
    guardVisibleFilterField,
    useFilterBarEffects,
  };

export default tableFilterBarEffectsModule;
