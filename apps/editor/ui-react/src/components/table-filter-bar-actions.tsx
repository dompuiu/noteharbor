import type DomainTypes from "../types/domain";
import FilterChipUnitView from "./table-filter-bar-chips";
import type { JSX } from "react";
import type TableFilterBarTypes from "./table-filter-bar.types";
import handleSearchKeyInput from "./table-filter-bar-keyboard";
import tableColumnsModule from "../lib/table-columns";
import tableFilterBarHelpersModule from "./table-filter-bar-helpers";

type ConditionsUpdater = TableFilterBarTypes["conditionsUpdater"];
type FilterBarBasicActions = TableFilterBarTypes["filterBarBasicActions"];
type FilterBarState = TableFilterBarTypes["filterBarState"];
type FilterChipUnit = TableFilterBarTypes["filterChipUnit"];
type TagNavigation = TableFilterBarTypes["tagNavigation"];

interface CreateFilterBarActionsOptions {
  readonly basicActions: FilterBarBasicActions;
  readonly hasRows: boolean;
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly onEscape?: () => void;
  readonly onFirstRow?: () => void;
  readonly state: FilterBarState;
  readonly tagNavigation: TagNavigation;
}

const { tagsColumnKey } = tableColumnsModule,
  { negatedPrefix, parseEditedConditionDraft } = tableFilterBarHelpersModule,
  createFilterBarActions = function createFilterBarActions({
    basicActions,
    hasRows,
    onConditionsChange,
    onEscape,
    onFirstRow,
    state,
    tagNavigation,
  }: CreateFilterBarActionsOptions): {
    clearAllFilters: () => void;
    handleSearchKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    renderChipUnit: (chip: FilterChipUnit) => JSX.Element;
  } {
    const removeCondition = function removeCondition(id: string): void {
        onConditionsChange((current) =>
          current.filter((condition) => condition.id !== id),
        );
      },
      clearAllFilters = function clearAllFilters(): void {
        onConditionsChange([]);
      },
      startConditionEdit = function startConditionEdit(
        condition: DomainTypes.FilterCondition,
      ): void {
        state.setEditingConditionId(condition.id);
        state.setConditionDraft(
          `${negatedPrefix(condition.negated)}${condition.value}`,
        );
      },
      cancelConditionEdit = function cancelConditionEdit(): void {
        state.setEditingConditionId(undefined);
        state.setConditionDraft("");
      },
      commitConditionEdit = function commitConditionEdit(): void {
        if (state.editingConditionId === undefined) {
          return;
        }

        const id = state.editingConditionId,
          raw = state.conditionDraft.trim();
        state.setEditingConditionId(undefined);
        state.setConditionDraft("");

        onConditionsChange((current) => {
          const { negated, value } = parseEditedConditionDraft(raw);

          if (!value) {
            return current.filter((condition) => condition.id !== id);
          }

          return current.map((condition) => {
            if (condition.id === id) {
              return { ...condition, negated, value };
            }
            return condition;
          });
        });
      },
      handOffToRows = function handOffToRows(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        event.preventDefault();

        if (hasRows) {
          onFirstRow?.();
        } else {
          event.currentTarget.blur();
        }
      },
      handleSearchKeyDown = function handleSearchKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        const isTagsField = state.filterField === tagsColumnKey;

        handleSearchKeyInput(event, {
          commitFilterDraft: basicActions.commitFilterDraft,
          handOffToRows,
          onEscape,
          // The tags list opens on demand: typing opens it, and so does a plain
          // Down. The other fields keep handing a plain Down to the first row.
          tagListOpen:
            isTagsField &&
            state.tagSuggestionOpen &&
            state.tagMatches.length > 0,
          tagNavigation,
          tagsField: isTagsField,
          toggleCommitMode: basicActions.toggleCommitMode,
        });
      },
      renderChipUnit = function renderChipUnit(
        chip: FilterChipUnit,
      ): JSX.Element {
        return (
          <FilterChipUnitView
            chip={chip}
            conditionDraft={state.conditionDraft}
            editingConditionId={state.editingConditionId}
            filterInputId={state.filterInputId}
            key={chip.condition.id}
            onCancelEdit={cancelConditionEdit}
            onChangeDraft={state.setConditionDraft}
            onCommitEdit={commitConditionEdit}
            onRemove={removeCondition}
            onStartEdit={startConditionEdit}
          />
        );
      };

    return { clearAllFilters, handleSearchKeyDown, renderChipUnit };
  };

export default createFilterBarActions;
