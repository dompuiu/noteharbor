import type DomainTypes from "../types/domain";
import noteViewFilterPlanModule from "./note-view-filter-plan";
import tableColumnsModule from "./table-columns";

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

interface FilterNotesOptions {
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

// Filter matching helpers shared by the Table screen, the All notes screen,
// And the Showcase note picker.
const {
    compileCondition,
    compileGroups,
    doesCompiledConditionMatch,
    doesNoteMatchCompiledGroups,
  } = noteViewFilterPlanModule,
  { getTableColumn } = tableColumnsModule,
  makeColumnLookup = function makeColumnLookup(
    columns: readonly DomainTypes.TableColumn[] | undefined,
  ): ColumnLookup {
    if (!columns) {
      return getTableColumn;
    }
    const byKey = new Map<string, DomainTypes.TableColumn>(
      columns.map((column) => [column.key, column]),
    );
    // eslint-disable-next-line react/function-component-definition -- lookup helper, not a component
    return (key) => byKey.get(key) ?? undefined;
  },
  doesConditionMatch = function doesConditionMatch(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: {
      readonly getColumn: ColumnLookup;
      readonly searchColumns: readonly DomainTypes.TableColumn[];
    },
  ): boolean {
    return doesCompiledConditionMatch(
      note,
      compileCondition(condition, context),
      context,
    );
  },
  filterNotesByConditions = function filterNotesByConditions(
    noteList: readonly DomainTypes.Note[],
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
    { columns, searchColumns }: FilterNotesOptions,
  ): readonly DomainTypes.Note[] {
    if (conditions === undefined || conditions.length === 0) {
      return noteList;
    }
    const context = { getColumn: makeColumnLookup(columns), searchColumns },
      groups = compileGroups(conditions, context);
    if (groups.length === 0) {
      return noteList;
    }
    return noteList.filter((note) =>
      doesNoteMatchCompiledGroups(note, groups, context),
    );
  },
  noteViewFiltersModule = {
    doesConditionMatch,
    filterNotesByConditions,
    makeColumnLookup,
  };

export default noteViewFiltersModule;
