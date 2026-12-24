import type DomainTypes from "../types/domain";
import matchesCatalogFamily from "./catalog-family";
import noteViewValuesModule from "./note-view-values";
import tableColumnsModule from "./table-columns";

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

interface ConditionMatchContext {
  readonly getColumn: ColumnLookup;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface FilterNotesOptions {
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

type ScalarFilter = ReturnType<typeof parseScalarFilters>[number];

// Filter matching helpers shared by the Table screen, the All notes screen,
// And the Showcase note picker.
const { parseFilterValue, parseScalarFilters, valueToString } =
    noteViewValuesModule,
  { getTableColumn, matchesSearchQuery } = tableColumnsModule,
  doesMatchCatalogFilterValue = function doesMatchCatalogFilterValue(
    noteValue: string,
    filterValue: string,
  ): boolean {
    if (!noteValue.startsWith(filterValue)) {
      return false;
    }

    if (/^[a-z]+$/.test(filterValue)) {
      return true;
    }

    const nextCharacter = noteValue.charAt(filterValue.length);
    return !nextCharacter || !/\d/.test(nextCharacter);
  },
  doesMatchSingleFilterValue = function doesMatchSingleFilterValue(
    noteValue: string,
    filterValue: string,
    matchMode: DomainTypes.MatchMode = "includes",
  ): boolean {
    if (matchMode === "catalogPrefix") {
      return doesMatchCatalogFilterValue(noteValue, filterValue);
    }
    if (matchMode === "catalogFamily") {
      return matchesCatalogFamily(noteValue, filterValue);
    }
    if (matchMode === "startsWith") {
      return noteValue.startsWith(filterValue);
    }
    return noteValue.includes(filterValue);
  },
  // A screen may own a column set the shared table model does not know (the
  // Showcase note picker adds its cross-collection scope). A caller that passes
  // `columns` resolves through them; everyone else keeps the table model.
  makeColumnLookup = function makeColumnLookup(
    columns: readonly DomainTypes.TableColumn[] | undefined,
  ): ColumnLookup {
    if (!columns) {
      return getTableColumn;
    }

    const byKey = new Map<string, DomainTypes.TableColumn>(
      columns.map((column): readonly [string, DomainTypes.TableColumn] => {
        const returnValue: [string, DomainTypes.TableColumn] = [
          column.key,
          column,
        ];
        return returnValue;
      }),
    );

    // eslint-disable-next-line react/function-component-definition -- lookup helper, not a component
    return (key) => byKey.get(key) ?? undefined;
  },
  doesParsedFilterMatch = function doesParsedFilterMatch(
    noteValue: string,
    parsed: Readonly<ReturnType<typeof parseFilterValue>>,
    column: Readonly<DomainTypes.TableColumn>,
  ): boolean {
    const hasMatch = doesMatchSingleFilterValue(
      noteValue.toLowerCase(),
      parsed.value,
      column.matchMode,
    );

    if (parsed.negated) {
      return !hasMatch;
    }
    return hasMatch;
  },
  doesMatchColumnFilterValue = function doesMatchColumnFilterValue(
    noteValue: string,
    rawFilterValue: unknown,
    column: DomainTypes.TableColumn,
  ): boolean {
    const parsed = parseFilterValue(rawFilterValue, column.normalize);

    if (!parsed.value) {
      return true;
    }
    return doesParsedFilterMatch(noteValue, parsed, column);
  },
  doesTagFilterMatch = function doesTagFilterMatch(
    noteTagNames: readonly string[],
    filter: ScalarFilter,
  ): boolean {
    const hasMatch = noteTagNames.some((tagName) =>
      tagName.startsWith(filter.value),
    );

    if (filter.negated) {
      return !hasMatch;
    }
    return hasMatch;
  },
  doesTagFiltersMatch = function doesTagFiltersMatch(
    note: DomainTypes.Note,
    filters: readonly ScalarFilter[],
  ): boolean {
    const noteTagNames = note.tags.map((tag) => tag.name.trim().toLowerCase());

    return filters.every((filter) => doesTagFilterMatch(noteTagNames, filter));
  },
  doesMatchTagFilter = function doesMatchTagFilter(
    note: DomainTypes.Note,
    rawFilterValue: unknown,
  ): boolean {
    const filters = parseScalarFilters(rawFilterValue);

    if (filters.length === 0) {
      return true;
    }
    return doesTagFiltersMatch(note, filters);
  },
  // Filter chips: one field, one value, optionally negated. Values inside a
  // Field are ORed; different fields are ANDed; a negation must not match.
  groupConditions = function groupConditions(
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
  ): Map<DomainTypes.FilterField, readonly DomainTypes.FilterCondition[]> {
    const groups = new Map<
        DomainTypes.FilterField,
        DomainTypes.FilterCondition[]
      >(),
      conditionList = conditions ?? [];

    for (const condition of conditionList) {
      if (!groups.has(condition.field)) {
        groups.set(condition.field, []);
      }
      groups.get(condition.field)?.push(condition);
    }

    return groups;
  },
  doesConditionMatchColumn = function doesConditionMatchColumn(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: ConditionMatchContext,
  ): boolean {
    const column = context.getColumn(condition.field);

    if (!column) {
      return true;
    }
    if (column.isTags) {
      return doesMatchTagFilter(note, condition.value);
    }

    return doesMatchColumnFilterValue(
      valueToString(note, column.key, context.getColumn),
      condition.value,
      column,
    );
  },
  doesConditionMatch = function doesConditionMatch(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: ConditionMatchContext,
  ): boolean {
    if (condition.field === "all") {
      return matchesSearchQuery(note, condition.value, context.searchColumns);
    }

    return doesConditionMatchColumn(note, condition, context);
  },
  doesNegatedConditionBlock = function doesNegatedConditionBlock(
    note: DomainTypes.Note,
    list: readonly DomainTypes.FilterCondition[],
    context: ConditionMatchContext,
  ): boolean {
    for (const condition of list) {
      if (condition.negated && doesConditionMatch(note, condition, context)) {
        return true;
      }
    }
    return false;
  },
  doesConditionGroupMatch = function doesConditionGroupMatch(
    note: DomainTypes.Note,
    list: readonly DomainTypes.FilterCondition[],
    context: ConditionMatchContext,
  ): boolean {
    const positives = list.filter((condition) => !condition.negated);

    if (
      positives.length > 0 &&
      positives.every(
        (condition) => !doesConditionMatch(note, condition, context),
      )
    ) {
      return false;
    }
    return !doesNegatedConditionBlock(note, list, context);
  },
  doesNoteMatchConditions = function doesNoteMatchConditions(
    note: DomainTypes.Note,
    groupLists: readonly (readonly DomainTypes.FilterCondition[])[],
    context: ConditionMatchContext,
  ): boolean {
    for (const list of groupLists) {
      if (!doesConditionGroupMatch(note, list, context)) {
        return false;
      }
    }
    return true;
  },
  filterNotesByConditions = function filterNotesByConditions(
    noteList: readonly DomainTypes.Note[],
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
    { columns, searchColumns }: FilterNotesOptions,
  ): readonly DomainTypes.Note[] {
    if (conditions === undefined || conditions.length === 0) {
      return noteList;
    }

    const groups = groupConditions(conditions),
      context: ConditionMatchContext = {
        getColumn: makeColumnLookup(columns),
        searchColumns,
      };

    return noteList.filter((note) =>
      doesNoteMatchConditions(note, groups.values().toArray(), context),
    );
  },
  noteViewFiltersModule = {
    doesConditionMatch,
    filterNotesByConditions,
    makeColumnLookup,
  };

export default noteViewFiltersModule;
