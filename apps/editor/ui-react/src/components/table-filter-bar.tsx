import { type JSX, forwardRef } from "react";
import type DomainTypes from "../types/domain";
import FilterChipRow from "./table-filter-bar-chip-row";
import FilterFieldMenu from "./filter-field-menu";
import type TableFilterBarTypes from "./table-filter-bar.types";
import TagSuggestionDropdown from "./table-filter-bar-tag-suggestions";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import createFilterBarActions from "./table-filter-bar-actions";
import listboxChromeModule from "../lib/listbox-chrome";
import tableColumnsModule from "../lib/table-columns";
import tableFilterBarChipHooksModule from "./table-filter-bar-chip-hooks";
import tableFilterBarEffectsModule from "./table-filter-bar-effects";
import tableFilterBarHelpersModule from "./table-filter-bar-helpers";
import tableFilterBarStateModule from "./table-filter-bar-state";
import tableFilterBarStatusModule from "./table-filter-bar-status";
import tableFiltersModule from "../lib/table-filters";
import useFilterBarTagState from "./table-filter-bar-tag-state";

type ConditionsUpdater = TableFilterBarTypes["conditionsUpdater"];
type FilterChipUnit = TableFilterBarTypes["filterChipUnit"];
type TableFilterBarHandle = TableFilterBarTypes["tableFilterBarHandle"];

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

const { asFilterField, resolveAriaAutocomplete, resolveInputBlur } =
    tableFilterBarHelpersModule,
  { FilterEmptyHint, FilterModeStatus, TableSearchIcon, resolveModeView } =
    tableFilterBarStatusModule,
  { createFilterBarBasicActions, useFilterBarState } =
    tableFilterBarStateModule,
  { guardVisibleFilterField, useFilterBarEffects } =
    tableFilterBarEffectsModule,
  { useFilterBarChipPlan, useFilterBarChipUnits } =
    tableFilterBarChipHooksModule,
  { tagsColumnKey } = tableColumnsModule,
  { ariaControlsFor } = listboxChromeModule,
  { defaultFilterField, filterFieldLabel, filterPlaceholderFor } =
    tableFiltersModule,
  // The filter bar owns its draft. Typing, the field picker, tag suggestions and
  // Inline chip editing are local state, so a keystroke never re-renders the
  // Table body; only a committed chip reaches the table through
  // `onConditionsChange`.
  TableFilterBarRender = function TableFilterBarRender(
    {
      availableWidth,
      chipUnits: chipUnitsProperty,
      conditions,
      defaultField = defaultFilterField,
      hasRows,
      onConditionsChange,
      onEscape,
      onFirstRow,
      popoverClassName = "",
      searchColumns,
      tagNames,
    }: TableFilterBarProperties,
    reference: LockedForwardedReference<TableFilterBarHandle>,
  ): JSX.Element {
    const state = useFilterBarState({ defaultField, tagNames }),
      basicActions = createFilterBarBasicActions({
        onConditionsChange,
        state,
      }),
      tagState = useFilterBarTagState({ actions: basicActions, state }),
      chipUnitsState = useFilterBarChipUnits({
        chipUnits: chipUnitsProperty,
        conditions,
      }),
      chipPlanState = useFilterBarChipPlan({
        availableWidth,
        chipUnits: chipUnitsState.chipUnits,
      }),
      filterPlaceholder = filterPlaceholderFor(state.filterField),
      ariaAutocomplete = resolveAriaAutocomplete(state.filterField),
      ariaControls = ariaControlsFor(
        tagState.tagListVisible,
        "table-filter-tag-suggestions",
      ),
      inputBlurHandler = resolveInputBlur(
        state.filterField,
        basicActions.closeTagSuggestions,
      ),
      actions = createFilterBarActions({
        basicActions,
        hasRows,
        onConditionsChange,
        onEscape,
        onFirstRow,
        state,
        tagNavigation: tagState.tagNavigation,
      }),
      modeView = resolveModeView({
        commitMode: state.commitMode,
        toggleCommitMode: basicActions.toggleCommitMode,
      });

    useFilterBarEffects({
      defaultField,
      ref: reference,
      state,
      tagListVisible: tagState.tagListVisible,
    });
    guardVisibleFilterField({ defaultField, searchColumns, state });

    return (
      <>
        <div className="table-search table-search--scoped" ref={state.fieldRef}>
          <TableSearchIcon />
          <FilterFieldMenu
            onChange={(field) => {
              state.setFilterField(asFilterField(field));
              state.searchInputRef.current?.focus();
            }}
            options={[
              { key: "all", label: filterFieldLabel("all") },
              ...searchColumns.map((column) => {
                const returnValue = {
                  key: column.key,
                  label: filterFieldLabel(asFilterField(column.key)),
                };
                return returnValue;
              }),
            ]}
            popoverClassName={popoverClassName}
            value={state.filterField}
          />
          <span aria-hidden="true" className="table-search-divider" />
          <input
            aria-autocomplete={ariaAutocomplete}
            aria-controls={ariaControls}
            aria-label={`Filter ${filterFieldLabel(state.filterField)}`}
            autoComplete="off"
            className="table-search-input"
            id={state.filterInputId}
            name="filter"
            onBlur={inputBlurHandler}
            onChange={(
              event: LockedReactChangeEvent<LockedHTMLInputElement>,
            ) => {
              state.setFilterDraft(event.target.value);
              state.setRangeRefused(false);

              if (state.filterField === tagsColumnKey) {
                basicActions.openTagSuggestions();
              }
            }}
            onKeyDown={actions.handleSearchKeyDown}
            placeholder={filterPlaceholder}
            ref={state.searchInputRef}
            type="search"
            value={state.filterDraft}
          />
          {state.filterField === tagsColumnKey && (
            <TagSuggestionsToggle
              extraClass="table-filter-tags-toggle"
              controlsId="table-filter-tag-suggestions"
              expanded={tagState.tagListVisible}
              onClick={() => {
                if (state.tagSuggestionOpen) {
                  basicActions.closeTagSuggestions();
                } else {
                  basicActions.openTagSuggestions();
                }
                state.searchInputRef.current?.focus();
              }}
              strokeWidth={2.4}
            />
          )}
          <FilterModeStatus
            commitMode={state.commitMode}
            filterDraft={state.filterDraft}
            modeView={modeView}
            rangeRefused={state.rangeRefused}
          />
        </div>
        {/* A mode flip moves focus back to the input, so the change needs its
            own polite announcement: the page never re-reads the button. */}
        <p
          aria-atomic="true"
          aria-live="polite"
          className="table-filter-mode-announcer"
        >
          {state.modeAnnouncement}
        </p>
        {tagState.tagListVisible && (
          <TagSuggestionDropdown
            onHighlight={state.setTagSuggestionIndex}
            onPick={basicActions.pickTagSuggestion}
            popoverClassName={popoverClassName}
            scrollOptionIntoView={tagState.tagNavigation.scrollOptionIntoView}
            tagMatches={state.tagMatches}
            tagSuggestionIndex={state.tagSuggestionIndex}
            tagSuggestionListRef={state.tagSuggestionListRef}
            trimmedTagDraft={tagState.trimmedTagDraft}
            visibleTagSuggestionPosition={tagState.visibleTagSuggestionPosition}
          />
        )}
        {chipUnitsState.chipUnits.length === 0 && (
          <FilterEmptyHint commitMode={state.commitMode} />
        )}
        {chipUnitsState.chipUnits.length > 0 && (
          <FilterChipRow
            clearAllFilters={actions.clearAllFilters}
            hiddenChipUnits={chipPlanState.hiddenChipUnits}
            popoverClassName={popoverClassName}
            renderChipUnit={actions.renderChipUnit}
            visibleChipUnits={chipPlanState.visibleChipUnits}
          />
        )}
      </>
    );
  },
  TableFilterBar = forwardRef<TableFilterBarHandle, TableFilterBarProperties>(
    TableFilterBarRender,
  );

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { TableFilterBarHandle };

export default TableFilterBar;
