import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import FilterChipUnitView from "./table-filter-bar-chips";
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

interface FilterBarActions {
  readonly clearAllFilters: () => void;
  readonly handleSearchKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly renderChipUnit: (chip: FilterChipUnit) => JSX.Element;
}

interface ChipEditHandlers {
  readonly cancelConditionEdit: () => void;
  readonly commitConditionEdit: () => void;
  readonly onRemove: (id: string) => void;
  readonly startConditionEdit: (condition: DomainTypes.FilterCondition) => void;
}

type SearchKeyOptions = Parameters<typeof handleSearchKeyInput>[1];
type ChipUnitViewProperties = ComponentProps<typeof FilterChipUnitView>;

const { tagsColumnKey } = tableColumnsModule,
  { negatedPrefix, parseEditedConditionDraft } = tableFilterBarHelpersModule,
  removeConditionHandler = function removeConditionHandler(
    onConditionsChange: (updater: ConditionsUpdater) => void,
  ): (id: string) => void {
    return (id): void => {
      onConditionsChange((current) =>
        current.filter((condition) => condition.id !== id),
      );
    };
  },
  startConditionEditHandler = function startConditionEditHandler(
    state: FilterBarState,
  ): (condition: DomainTypes.FilterCondition) => void {
    return (condition): void => {
      state.setEditingConditionId(condition.id);
      state.setConditionDraft(
        `${negatedPrefix(condition.negated)}${condition.value}`,
      );
    };
  },
  cancelConditionEditHandler = function cancelConditionEditHandler(
    state: FilterBarState,
  ): () => void {
    return (): void => {
      state.setEditingConditionId(undefined);
      state.setConditionDraft("");
    };
  },
  applyConditionEdit = function applyConditionEdit(
    current: readonly DomainTypes.FilterCondition[],
    id: string,
    raw: string,
  ): readonly DomainTypes.FilterCondition[] {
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
  },
  applyCommitEdit = function applyCommitEdit(
    options: CreateFilterBarActionsOptions,
    id: string,
  ): void {
    const raw = options.state.conditionDraft.trim();
    options.state.setEditingConditionId(undefined);
    options.state.setConditionDraft("");
    options.onConditionsChange((current) =>
      applyConditionEdit(current, id, raw),
    );
  },
  commitConditionEditHandler = function commitConditionEditHandler(
    options: CreateFilterBarActionsOptions,
  ): () => void {
    return (): void => {
      const id = options.state.editingConditionId;
      if (id !== undefined) {
        applyCommitEdit(options, id);
      }
    };
  },
  handOffToRowsHandler = function handOffToRowsHandler(
    hasRows: boolean,
    onFirstRow: (() => void) | undefined,
  ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      event.preventDefault();
      if (hasRows) {
        onFirstRow?.();
      } else {
        event.currentTarget.blur();
      }
    };
  },
  isTagListOpenFor = function isTagListOpenFor(
    options: CreateFilterBarActionsOptions,
  ): boolean {
    return (
      options.state.filterField === tagsColumnKey &&
      options.state.tagSuggestionOpen &&
      options.state.tagMatches.length > 0
    );
  },
  searchKeyInputOptions = function searchKeyInputOptions(
    options: CreateFilterBarActionsOptions,
    handOffToRows: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void,
  ): SearchKeyOptions {
    return {
      commitFilterDraft: options.basicActions.commitFilterDraft,
      handOffToRows,
      onEscape: options.onEscape,
      tagListOpen: isTagListOpenFor(options),
      tagNavigation: options.tagNavigation,
      tagsField: options.state.filterField === tagsColumnKey,
      toggleCommitMode: options.basicActions.toggleCommitMode,
    };
  },
  createSearchKeyHandler = function createSearchKeyHandler(
    options: CreateFilterBarActionsOptions,
  ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
    const handOffToRows = handOffToRowsHandler(
      options.hasRows,
      options.onFirstRow,
    );
    return (event): void => {
      handleSearchKeyInput(
        event,
        searchKeyInputOptions(options, handOffToRows),
      );
    };
  },
  chipUnitViewProperties = function chipUnitViewProperties(
    options: CreateFilterBarActionsOptions,
    chip: FilterChipUnit,
    handlers: ChipEditHandlers,
  ): ChipUnitViewProperties {
    return {
      chip,
      conditionDraft: options.state.conditionDraft,
      editingConditionId: options.state.editingConditionId,
      filterInputId: options.state.filterInputId,
      onCancelEdit: handlers.cancelConditionEdit,
      onChangeDraft: options.state.setConditionDraft,
      onCommitEdit: handlers.commitConditionEdit,
      onRemove: handlers.onRemove,
      onStartEdit: handlers.startConditionEdit,
    };
  },
  createChipUnitRenderer = function createChipUnitRenderer(
    options: CreateFilterBarActionsOptions,
    handlers: ChipEditHandlers,
  ): (chip: FilterChipUnit) => JSX.Element {
    return function renderChipUnit(chip: FilterChipUnit): JSX.Element {
      return (
        <FilterChipUnitView
          {...chipUnitViewProperties(options, chip, handlers)}
          key={chip.condition.id}
        />
      );
    };
  },
  createChipEditHandlers = function createChipEditHandlers(
    options: CreateFilterBarActionsOptions,
  ): ChipEditHandlers {
    return {
      cancelConditionEdit: cancelConditionEditHandler(options.state),
      commitConditionEdit: commitConditionEditHandler(options),
      onRemove: removeConditionHandler(options.onConditionsChange),
      startConditionEdit: startConditionEditHandler(options.state),
    };
  },
  createClearAllHandler = function createClearAllHandler(
    onConditionsChange: (updater: ConditionsUpdater) => void,
  ): () => void {
    return (): void => {
      onConditionsChange([]);
    };
  },
  createFilterBarActions = function createFilterBarActions(
    options: CreateFilterBarActionsOptions,
  ): FilterBarActions {
    const handlers = createChipEditHandlers(options),
      handleSearchKeyDown = createSearchKeyHandler(options),
      renderChipUnit = createChipUnitRenderer(options, handlers);
    return {
      clearAllFilters: createClearAllHandler(options.onConditionsChange),
      handleSearchKeyDown,
      renderChipUnit,
    };
  };

export default createFilterBarActions;
