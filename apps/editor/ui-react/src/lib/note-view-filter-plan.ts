/* oxlint-disable eslint/max-lines, eslint/one-var -- compiled filter plan kept in one module; formatter splits declarations */
// oxlint-disable eslint/max-lines, eslint/one-var -- compiled filter plan kept in one module; formatter splits declarations
import type DomainTypes from "../types/domain";
import matchesCatalogFamily from "./catalog-family";
import noteViewValuesModule from "./note-view-values";
import tableColumnsModule from "./table-columns";

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

interface ConditionMatchContext {
  readonly getColumn: ColumnLookup;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

type ScalarFilter = ReturnType<typeof parseScalarFilters>[number];

interface CompiledSearch {
  readonly kind: "search";
  readonly query: ReturnType<typeof compileSearchQuery>;
}

interface CompiledTag {
  readonly kind: "tags";
  readonly filters: readonly ScalarFilter[];
}

interface CompiledColumn {
  readonly kind: "column";
  readonly column: DomainTypes.TableColumn;
  readonly value: string;
  readonly valueNegated: boolean;
}

interface CompiledAlways {
  readonly kind: "always";
}

type CompiledCondition =
  | CompiledAlways
  | CompiledColumn
  | CompiledSearch
  | CompiledTag;

interface CompiledGroup {
  readonly negatives: readonly CompiledCondition[];
  readonly positives: readonly CompiledCondition[];
}

const { parseFilterValue, parseScalarFilters, valueToString } =
    noteViewValuesModule,
  { compileSearchQuery, doesMatchCompiledSearchQuery } = tableColumnsModule,
  noteTagNamesCache = new WeakMap<object, readonly string[]>(),
  noteColumnValueCaches = new WeakMap<object, Map<string, string>>(),
  getNoteTagNames = function getNoteTagNames(
    note: DomainTypes.Note,
  ): readonly string[] {
    let names = noteTagNamesCache.get(note);
    if (!names) {
      names = note.tags.map((tag) => tag.name.trim().toLowerCase());
      noteTagNamesCache.set(note, names);
    }
    return names;
  },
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
  compileTagCondition = function compileTagCondition(
    condition: DomainTypes.FilterCondition,
  ): CompiledCondition {
    const filters = parseScalarFilters(condition.value);
    if (filters.length === 0) {
      return { kind: "always" };
    }
    return { filters, kind: "tags" };
  },
  compileValueCondition = function compileValueCondition(
    condition: DomainTypes.FilterCondition,
    column: DomainTypes.TableColumn,
  ): CompiledCondition {
    const parsed = parseFilterValue(condition.value, column.normalize);
    if (!parsed.value) {
      return { kind: "always" };
    }
    return {
      column,
      kind: "column",
      value: parsed.value,
      valueNegated: parsed.negated,
    };
  },
  compileColumnCondition = function compileColumnCondition(
    condition: DomainTypes.FilterCondition,
    context: ConditionMatchContext,
  ): CompiledCondition {
    const column = context.getColumn(condition.field);
    if (!column) {
      return { kind: "always" };
    }
    if (column.isTags) {
      return compileTagCondition(condition);
    }
    return compileValueCondition(condition, column);
  },
  compileCondition = function compileCondition(
    condition: DomainTypes.FilterCondition,
    context: ConditionMatchContext,
  ): CompiledCondition {
    if (condition.field === "all") {
      const query = compileSearchQuery(condition.value, context.searchColumns);
      if (query.terms.length === 0) {
        return { kind: "always" };
      }
      return { kind: "search", query };
    }
    return compileColumnCondition(condition, context);
  },
  pushCompiledCondition = function pushCompiledCondition(
    entry: CompiledCondition,
    condition: DomainTypes.FilterCondition,
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- mutable buckets are filled during compile
    buckets: { negatives: CompiledCondition[]; positives: CompiledCondition[] },
  ): void {
    if (entry.kind === "always") {
      return;
    }
    if (condition.negated) {
      buckets.negatives.push(entry);
      return;
    }
    buckets.positives.push(entry);
  },
  compileGroup = function compileGroup(
    list: readonly DomainTypes.FilterCondition[],
    context: ConditionMatchContext,
  ): CompiledGroup | undefined {
    const negatives: CompiledCondition[] = [],
      positives: CompiledCondition[] = [];
    for (const condition of list) {
      pushCompiledCondition(compileCondition(condition, context), condition, {
        negatives,
        positives,
      });
    }
    if (negatives.length === 0 && positives.length === 0) {
      return undefined;
    }
    return { negatives, positives };
  },
  compileGroups = function compileGroups(
    conditions: readonly DomainTypes.FilterCondition[],
    context: ConditionMatchContext,
  ): readonly CompiledGroup[] {
    const groups = groupConditions(conditions),
      compiled: CompiledGroup[] = [];
    for (const list of groups.values()) {
      const group = compileGroup(list, context);
      if (group) {
        compiled.push(group);
      }
    }
    return compiled;
  },
  getLowercasedColumnValue = function getLowercasedColumnValue(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
    getColumn: ColumnLookup,
  ): string {
    const existing = noteColumnValueCaches.get(note),
      cache = existing ?? new Map<string, string>();
    if (!existing) {
      noteColumnValueCaches.set(note, cache);
    }
    const cached = cache.get(column.key);
    if (cached !== undefined) {
      return cached;
    }
    const value = valueToString(note, column.key, getColumn).toLowerCase();
    cache.set(column.key, value);
    return value;
  },
  doesCompiledColumnMatch = function doesCompiledColumnMatch(
    note: DomainTypes.Note,
    entry: CompiledColumn,
    getColumn: ColumnLookup,
  ): boolean {
    const noteValue = getLowercasedColumnValue(note, entry.column, getColumn);
    const hasMatch = doesMatchSingleFilterValue(
      noteValue,
      entry.value,
      entry.column.matchMode,
    );
    if (entry.valueNegated) {
      return !hasMatch;
    }
    return hasMatch;
  },
  doesCompiledTagMatch = function doesCompiledTagMatch(
    note: DomainTypes.Note,
    entry: CompiledTag,
  ): boolean {
    const noteTagNames = getNoteTagNames(note);
    return entry.filters.every((filter) => {
      const hasMatch = noteTagNames.some((tagName) =>
        tagName.startsWith(filter.value),
      );
      if (filter.negated) {
        return !hasMatch;
      }
      return hasMatch;
    });
  },
  doesCompiledConditionMatch = function doesCompiledConditionMatch(
    note: DomainTypes.Note,
    entry: CompiledCondition,
    context: ConditionMatchContext,
  ): boolean {
    if (entry.kind === "always") {
      return true;
    }
    if (entry.kind === "search") {
      return doesMatchCompiledSearchQuery(note, entry.query);
    }
    if (entry.kind === "tags") {
      return doesCompiledTagMatch(note, entry);
    }
    return doesCompiledColumnMatch(note, entry, context.getColumn);
  },
  doesCompiledGroupMatch = function doesCompiledGroupMatch(
    note: DomainTypes.Note,
    group: CompiledGroup,
    context: ConditionMatchContext,
  ): boolean {
    if (
      group.positives.length > 0 &&
      group.positives.every(
        (entry) => !doesCompiledConditionMatch(note, entry, context),
      )
    ) {
      return false;
    }
    for (const entry of group.negatives) {
      if (doesCompiledConditionMatch(note, entry, context)) {
        return false;
      }
    }
    return true;
  },
  doesNoteMatchCompiledGroups = function doesNoteMatchCompiledGroups(
    note: DomainTypes.Note,
    groups: readonly CompiledGroup[],
    context: ConditionMatchContext,
  ): boolean {
    for (const group of groups) {
      if (!doesCompiledGroupMatch(note, group, context)) {
        return false;
      }
    }
    return true;
  },
  noteViewFilterPlanModule = {
    compileCondition,
    compileGroups,
    doesCompiledConditionMatch,
    doesNoteMatchCompiledGroups,
  };

export default noteViewFilterPlanModule;
