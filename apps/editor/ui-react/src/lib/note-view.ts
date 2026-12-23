import type DomainTypes from "../types/domain";
import matchesCatalogFamily from "./catalog-family";
import tableColumnsModule from "./table-columns";
import tableFiltersModule from "./table-filters";
import textValue from "./text";

// Filtering, sorting, and URL-condition helpers shared by the Table screen,
// The All notes screen, and the Showcase note picker. The logic used to live
// In NotesTable.jsx; it moved here unchanged so every screen reads one
// Definition of filter and sort semantics.

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

interface ConditionMatchContext {
  readonly getColumn: ColumnLookup;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface MarkContext extends ConditionMatchContext {
  readonly marks: Readonly<Record<string, readonly string[]>>;
  readonly normalized: boolean;
}

interface FilterNotesOptions {
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface MarksForNoteOptions {
  readonly normalized?: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface SortNotesOptions {
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly direction: DomainTypes.SortDirection;
  readonly key: string;
}

interface ParsedFilterValue {
  readonly negated: boolean;
  readonly value: string;
}

interface SortEntry {
  readonly note: DomainTypes.Note;
  readonly text: string;
  readonly value: number | undefined;
}

// One shared collator: same result as String.localeCompare with these
// Options, without rebuilding the collator on every comparison.
const {
    columnSearchMatches,
    dataColumns,
    defaultSortKey,
    getTableColumn,
    matchesSearchQuery,
    noteField,
    tagsColumnKey,
    validSortKeys,
  } = tableColumnsModule,
  { makeCondition } = tableFiltersModule,
  rowSortCollator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  }),
  valueToString = function valueToString(
    note: DomainTypes.Note,
    key: string,
    getColumn: ColumnLookup = getTableColumn,
  ): string {
    if (getColumn(key)?.isTags === true) {
      return note.tags.map((tag) => tag.name).join(", ");
    }

    return textValue(noteField(note, key) ?? "");
  },
  parseFilterBase = function parseFilterBase(normalized: string): {
    readonly negated: boolean;
    readonly rawValue: string;
  } {
    if (normalized.startsWith("!")) {
      return { negated: true, rawValue: normalized.slice(1).trim() };
    }
    return { negated: false, rawValue: normalized };
  },
  normalizeFilterValue = function normalizeFilterValue(
    rawValue: string,
    normalizeValue: ((value: string) => string) | undefined,
  ): string {
    if (normalizeValue) {
      return normalizeValue(rawValue);
    }
    return rawValue;
  },
  parseFilterValue = function parseFilterValue(
    rawValue: unknown,
    normalizeValue: ((value: string) => string) | undefined,
  ): ParsedFilterValue {
    const normalized = textValue(rawValue ?? "")
      .trim()
      .toLowerCase();
    if (!normalized) {
      return { negated: false, value: "" };
    }

    {
      const { negated, rawValue: baseValue } = parseFilterBase(normalized),
        value = normalizeFilterValue(baseValue, normalizeValue);

      if (value) {
        return { negated, value };
      }
      return { negated: false, value: "" };
    }
  },
  parseScalarFilters = function parseScalarFilters(
    rawFilterValue: unknown,
    normalizeValue?: (value: string) => string,
  ): readonly { readonly negated: boolean; readonly value: string }[] {
    return textValue(rawFilterValue ?? "")
      .split(",")
      .map((value) => parseFilterValue(value, normalizeValue))
      .filter(({ value }) => value);
  },
  // The table's catalog filter is a prefix filter, not the catalog-family rule:
  // It accepts any non-digit suffix (`22-3` matches `22`), which keeps separator
  // Notations searchable. A letters-only filter still has to reach letter-prefixed
  // Numbers (`M` matches `M1`), so it skips the digit guard entirely.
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
  doesMatchColumnFilterValue = function doesMatchColumnFilterValue(
    noteValue: string,
    rawFilterValue: unknown,
    column: DomainTypes.TableColumn,
  ): boolean {
    const parsed = parseFilterValue(rawFilterValue, column.normalize);

    if (!parsed.value) {
      return true;
    }

    {
      const hasMatch = doesMatchSingleFilterValue(
        noteValue.toLowerCase(),
        parsed.value,
        column.matchMode,
      );
      if (parsed.negated) {
        return !hasMatch;
      }
      return hasMatch;
    }
  },
  doesMatchTagFilter = function doesMatchTagFilter(
    note: DomainTypes.Note,
    rawFilterValue: unknown,
  ): boolean {
    const filters = parseScalarFilters(rawFilterValue);

    if (filters.length === 0) {
      return true;
    }

    {
      const noteTagNames = note.tags.map((tag) =>
        tag.name.trim().toLowerCase(),
      );
      return filters.every(({ negated, value }) => {
        const hasMatch = noteTagNames.some((tagName) =>
          tagName.startsWith(value),
        );
        if (negated) {
          return !hasMatch;
        }
        return hasMatch;
      });
    }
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
  doesConditionMatch = function doesConditionMatch(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: ConditionMatchContext,
  ): boolean {
    if (condition.field === "all") {
      return matchesSearchQuery(note, condition.value, context.searchColumns);
    }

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
  collectionSortOrder = function collectionSortOrder(
    note: DomainTypes.Note,
  ): number {
    const value = Number(note.collection_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  noteOrderValue = function noteOrderValue(note: DomainTypes.Note): number {
    const value = Number(note.display_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  // The All notes screen's collection sort: collection sidebar order, then each
  // Collection's own note order. Direction reverses only the collection blocks,
  // So descending still reads naturally inside a collection.
  sortNotesByCollection = function sortNotesByCollection(
    noteList: readonly DomainTypes.Note[],
    direction: DomainTypes.SortDirection,
  ): readonly DomainTypes.Note[] {
    const sortedNotes = [...noteList];
    sortedNotes.sort((left, right) => {
      const leftOrder = collectionSortOrder(left),
        rightOrder = collectionSortOrder(right);

      if (leftOrder !== rightOrder) {
        if (direction === "desc") {
          return rightOrder - leftOrder;
        }
        return leftOrder - rightOrder;
      }

      return noteOrderValue(left) - noteOrderValue(right) || left.id - right.id;
    });
    return sortedNotes;
  },
  stripConditionNegation = function stripConditionNegation(rawValue: string): {
    negated: boolean;
    value: string;
  } {
    if (rawValue.startsWith("!")) {
      return { negated: true, value: rawValue.slice(1) };
    }
    return { negated: false, value: rawValue };
  },
  decodeConditionValue = function decodeConditionValue(
    value: string,
  ): string | undefined {
    try {
      return decodeURIComponent(value);
    } catch {
      return undefined;
    }
  },
  parseConditionValue = function parseConditionValue(
    rawValue: string,
  ): ParsedFilterValue | undefined {
    const { negated, value } = stripConditionNegation(rawValue),
      decoded = decodeConditionValue(value);

    if (decoded === undefined) {
      return undefined;
    }

    {
      const trimmedValue = decoded.trim();
      if (!trimmedValue) {
        return undefined;
      }
      return { negated, value: trimmedValue };
    }
  },
  filterFieldValues: Readonly<Set<string>> = new Set([
    "all",
    "collection_name",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
  ]),
  isFilterField = function isFilterField(
    value: string,
  ): value is DomainTypes.FilterField {
    return filterFieldValues.has(value);
  },
  filterFieldFromUrl = function filterFieldFromUrl(
    rawField: string,
  ): DomainTypes.FilterField | undefined {
    const value = decodeConditionValue(rawField);
    if (value !== undefined && isFilterField(value)) {
      return value;
    }
    return undefined;
  },
  parseConditionPart = function parseConditionPart(
    part: string,
  ): DomainTypes.FilterCondition | undefined {
    const separator = part.indexOf(":");
    if (separator <= 0) {
      return undefined;
    }

    {
      const parsedValue = parseConditionValue(part.slice(separator + 1)),
        field = filterFieldFromUrl(part.slice(0, separator));
      if (!parsedValue || !field) {
        return undefined;
      }

      return makeCondition(field, parsedValue.value, parsedValue.negated);
    }
  },
  addMark = function addMark(
    marks: Readonly<Record<string, readonly string[]>>,
    key: string,
    term: string,
  ): void {
    const list = marks[key] ?? [];
    if (!list.includes(term)) {
      Reflect.set(marks, key, [...list, term]);
    }
  },
  addNormalizedMark = function addNormalizedMark(
    column: DomainTypes.TableColumn,
    term: string,
    context: MarkContext,
  ): void {
    if (!context.normalized || !column.normalize) {
      return;
    }
    const normalizedTerm = column.normalize(term).trim();

    if (normalizedTerm && normalizedTerm !== term) {
      addMark(context.marks, column.key, normalizedTerm);
    }
  },
  markTermMatches = function markTermMatches(
    note: DomainTypes.Note,
    term: string,
    context: MarkContext,
  ): void {
    const matchingColumns = context.searchColumns.filter((column) =>
      columnSearchMatches(note, column, term),
    );

    for (const column of matchingColumns) {
      addMark(context.marks, column.key, term);

      // Find asks for the normalised spelling too: `2300` finds
      // `2,300`, and a row tinted with no visible mark reads as a bug.
      // Filters keep their existing raw-term marks.
      addNormalizedMark(column, term, context);
    }
  },
  markAllCondition = function markAllCondition(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: MarkContext,
  ): void {
    const terms = condition.value.toLowerCase().split(/\s+/).filter(Boolean);

    for (const term of terms) {
      markTermMatches(note, term, context);
    }
  },
  markCondition = function markCondition(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: MarkContext,
  ): void {
    if (condition.negated || !doesConditionMatch(note, condition, context)) {
      return;
    }

    if (condition.field !== "all") {
      addMark(context.marks, condition.field, condition.value);
      return;
    }

    markAllCondition(note, condition, context);
  },
  isMissingSortValue = function isMissingSortValue(
    value: number | undefined,
  ): boolean {
    return value === undefined || Number.isNaN(value);
  },
  resolveSortDirection = function resolveSortDirection(
    direction: DomainTypes.SortDirection,
  ): DomainTypes.SortDirection {
    if (direction === "desc") {
      return "desc";
    }
    return "asc";
  },
  resolveSortKey = function resolveSortKey(
    key: string,
    columns: readonly DomainTypes.TableColumn[] | undefined,
    getColumn: ColumnLookup,
  ): string {
    const candidate = getColumn(key);

    if (candidate === undefined || !candidate.sortable) {
      return defaultSortKey;
    }
    if (!columns && !validSortKeys.has(key)) {
      return defaultSortKey;
    }
    return key;
  },
  compareDefaultSort = function compareDefaultSort(
    left: DomainTypes.Note,
    right: DomainTypes.Note,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    const orderResult = noteOrderValue(left) - noteOrderValue(right),
      result = orderResult || left.id - right.id;

    if (sortDirection === "asc") {
      return result;
    }
    return -result;
  },
  resolveSortValue = function resolveSortValue(
    sortValue: DomainTypes.TableColumn["sortValue"],
    note: DomainTypes.Note,
  ): number | undefined {
    if (sortValue) {
      return sortValue(note);
    }
    return undefined;
  },
  decorateSortEntry = function decorateSortEntry({
    getColumn,
    note,
    sortKey,
    sortValue,
  }: {
    readonly getColumn: ColumnLookup;
    readonly note: DomainTypes.Note;
    readonly sortKey: string;
    readonly sortValue: DomainTypes.TableColumn["sortValue"];
  }): SortEntry {
    return {
      note,
      text: valueToString(note, sortKey, getColumn).toLowerCase(),
      value: resolveSortValue(sortValue, note),
    };
  },
  compareTextDirection = function compareTextDirection(
    leftText: string,
    rightText: string,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    const result = rowSortCollator.compare(leftText, rightText);
    if (sortDirection === "asc") {
      return result;
    }
    return -result;
  },
  compareResolvedSortValues = function compareResolvedSortValues(
    left: SortEntry,
    right: SortEntry,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    let result = rowSortCollator.compare(left.text, right.text);
    if (left.value !== right.value) {
      result = Number(left.value) - Number(right.value);
    }

    if (sortDirection === "asc") {
      return result;
    }
    return -result;
  },
  compareSortEntries = function compareSortEntries(
    left: SortEntry,
    right: SortEntry,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    const isLeftMissing = isMissingSortValue(left.value),
      isRightMissing = isMissingSortValue(right.value);

    if (isLeftMissing && isRightMissing) {
      // Both unreadable: fall back to the printed text, in the same
      // Direction, so a column of free-form values still reverses.
      return compareTextDirection(left.text, right.text, sortDirection);
    }

    // An unreadable value is an absence, not a smallest value: it sits at
    // The end in both directions instead of leading "sorted by date".
    if (isLeftMissing) {
      return 1;
    }
    if (isRightMissing) {
      return -1;
    }

    return compareResolvedSortValues(left, right, sortDirection);
  },
  serializeConditions = function serializeConditions(
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
  ): string {
    return (conditions ?? [])
      .map((condition) => {
        let text = "";
        if (condition.negated) {
          text = "!";
        }
        return `${encodeURIComponent(condition.field)}:${text}${encodeURIComponent(condition.value)}`;
      })
      .join(";");
  },
  parseConditionsParameter = function parseConditionsParameter(
    raw: unknown,
  ): readonly DomainTypes.FilterCondition[] {
    const parsed: DomainTypes.FilterCondition[] = [],
      parts = textValue(raw ?? "").split(";");

    for (const part of parts) {
      const condition = parseConditionPart(part);

      if (condition) {
        parsed.push(condition);
      }
    }

    return parsed;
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

    return noteList.filter((note) => {
      for (const list of groups.values()) {
        const positives = list.filter((condition) => !condition.negated);

        if (
          positives.length > 0 &&
          positives.every(
            (condition) => !doesConditionMatch(note, condition, context),
          )
        ) {
          return false;
        }

        for (const condition of list) {
          if (
            condition.negated &&
            doesConditionMatch(note, condition, context)
          ) {
            return false;
          }
        }
      }

      return true;
    });
  },
  // Which columns each row matched, so the table can mark the terms instead of
  // Leaving the collector to guess why a row is there.
  marksForNote = function marksForNote(
    note: DomainTypes.Note,
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
    { normalized = false, searchColumns }: MarksForNoteOptions,
  ): Record<string, readonly string[]> {
    const marks: Record<string, string[]> = {},
      conditionList = conditions ?? [],
      context: MarkContext = {
        getColumn: getTableColumn,
        marks,
        normalized,
        searchColumns,
      };

    for (const condition of conditionList) {
      markCondition(note, condition, context);
    }

    return marks;
  },
  sortNotesBySort = function sortNotesBySort(
    noteList: readonly DomainTypes.Note[],
    { columns, direction, key }: SortNotesOptions,
  ): readonly DomainTypes.Note[] {
    const getColumn = makeColumnLookup(columns),
      sortKey = resolveSortKey(key, columns, getColumn),
      sortDirection = resolveSortDirection(direction);

    if (sortKey === defaultSortKey) {
      const sortedNotes = [...noteList];
      sortedNotes.sort((left, right) =>
        compareDefaultSort(left, right, sortDirection),
      );
      return sortedNotes;
    }

    {
      // Ordering on the printed text is wrong the moment a column carries a
      // Number or a date (`1917` vs `01/01/1917`, `1,000 Lei` vs `100 Lei`), so
      // A column that can be read declares its own comparable value. Read both
      // Once per note: a comparator would run the column's parser O(n log n)
      // Times instead of n.
      const sortValue = getColumn(sortKey)?.sortValue ?? undefined,
        decorated = noteList.map((note) =>
          decorateSortEntry({ getColumn, note, sortKey, sortValue }),
        );

      decorated.sort((left, right) =>
        compareSortEntries(left, right, sortDirection),
      );

      return decorated.map((entry) => entry.note);
    }
  },
  // One composition for both note tables: optional collection scope, then the
  // Filter chips, then the order. `collectionSortKey` names the key that means
  // "group by collection" on the All notes screen; the Table screen leaves it
  // Null and sorts by its own display order.
  applyNoteView = function applyNoteView(
    noteList: readonly DomainTypes.Note[],
    {
      collectionId,
      collectionSortKey,
      conditions = [],
      searchColumns = dataColumns,
      sortDirection = "asc",
      sortKey,
    }: {
      readonly collectionId?: number;
      readonly collectionSortKey?: string;
      readonly conditions?: readonly DomainTypes.FilterCondition[];
      readonly searchColumns?: readonly DomainTypes.TableColumn[];
      readonly sortDirection?: DomainTypes.SortDirection;
      readonly sortKey?: string;
    } = {},
  ): readonly DomainTypes.Note[] {
    let scoped = noteList;
    if (collectionId !== undefined) {
      scoped = noteList.filter((note) => note.collection_id === collectionId);
    }

    const filtered = filterNotesByConditions(scoped, conditions, {
      searchColumns,
    });

    if (
      collectionSortKey !== undefined &&
      (sortKey === undefined || sortKey === collectionSortKey)
    ) {
      return sortNotesByCollection(filtered, sortDirection);
    }

    return sortNotesBySort(filtered, {
      direction: sortDirection,
      key: sortKey ?? defaultSortKey,
    });
  },
  // Clicking a tag in either table applies it as a Tags chip. A plain click adds
  // To the current Tags chips; Shift replaces them.
  addTagCondition = function addTagCondition(
    conditions: readonly DomainTypes.FilterCondition[],
    tagName: string,
    { replace = false }: { readonly replace?: boolean } = {},
  ): readonly DomainTypes.FilterCondition[] {
    let others = conditions;
    if (replace) {
      others = conditions.filter(
        (condition) => condition.field !== tagsColumnKey,
      );
    }

    if (
      others.some((condition) => {
        const isReturnValue =
          condition.field === tagsColumnKey &&
          !condition.negated &&
          condition.value.toLowerCase() === tagName.toLowerCase();
        return isReturnValue;
      })
    ) {
      return others;
    }

    if (!isFilterField(tagsColumnKey)) {
      throw new Error("The tags column key is not a filter field.");
    }

    return [...others, makeCondition(tagsColumnKey, tagName)];
  },
  noteViewModule = {
    addTagCondition,
    applyNoteView,
    filterNotesByConditions,
    marksForNote,
    noteOrderValue,
    parseConditionsParam: parseConditionsParameter,
    serializeConditions,
    sortNotesBySort,
  };

export default noteViewModule;
