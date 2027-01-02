import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import type allNotesScreenQueryModule from "./all-notes-screen-query";

type QueryBase = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryBase
>;
type QueryDetails = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryDetails
>;

interface ColumnContext {
  readonly base: QueryBase;
  readonly details: QueryDetails;
}

const { allNotesColumns, hideableAllNotesColumnKeys } = allNotesColumnsModule,
  { withColumns } = allNotesScreenHelpers,
  restoreColumn = function restoreColumn(
    base: QueryBase,
    key: string,
    currentKeys: readonly string[],
  ): void {
    const restored = hideableAllNotesColumnKeys.filter(
      (currentKey) => currentKey === key || currentKeys.includes(currentKey),
    );
    base.persisted.tableState.setState((current) =>
      withColumns(current, restored),
    );
  },
  dropColumnConditions = function dropColumnConditions(
    context: ColumnContext,
    key: string,
  ): void {
    const hasCondition = context.details
      .conditions()
      .some((condition) => condition.field === key);
    if (!hasCondition) {
      return;
    }
    context.base.persisted.route.handleConditionsChange((current) =>
      current.filter((condition) => condition.field !== key),
    );
  },
  resetSortIfColumnHidden = function resetSortIfColumnHidden(
    base: QueryBase,
    key: string,
  ): void {
    const { route, setSavedSort } = base.persisted;
    if (route.sortKey() !== key) {
      return;
    }
    setSavedSort({ sortDirection: "asc", sortKey: undefined });
    route.clearSortParam();
  },
  hideColumn = function hideColumn(
    context: ColumnContext,
    key: string,
    currentKeys: readonly string[],
  ): void {
    const remaining = currentKeys.filter((currentKey) => currentKey !== key);
    if (remaining.length === 0) {
      return;
    }
    dropColumnConditions(context, key);
    resetSortIfColumnHidden(context.base, key);
    context.base.persisted.tableState.setState((current) =>
      withColumns(current, remaining),
    );
  },
  toggleColumnVisibility = function toggleColumnVisibility(
    context: ColumnContext,
    key: string,
    currentKeys: readonly string[],
  ): void {
    if (currentKeys.includes(key)) {
      hideColumn(context, key, currentKeys);
      return;
    }
    restoreColumn(context.base, key, currentKeys);
  },
  useAllNotesColumnActions = function useAllNotesColumnActions(
    context: ColumnContext,
  ): Readonly<{ readonly handleToggleColumn: (key: string) => void }> {
    const handleToggleColumn = function handleToggleColumn(key: string): void {
      const column = allNotesColumns.find((entry) => entry.key === key);
      if (column?.hideable !== true) {
        return;
      }
      toggleColumnVisibility(
        context,
        key,
        context.base.columns.visibleColumnKeys(),
      );
    };
    return { handleToggleColumn };
  },
  allNotesScreenColumnsModule = {
    useAllNotesColumnActions,
  };

export default allNotesScreenColumnsModule;
