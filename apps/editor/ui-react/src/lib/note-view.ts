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

interface FilterOptions {
  readonly multiple?: boolean;
  readonly normalizeFilterValue?: (value: string) => string;
}

interface FilterValueOptions extends FilterOptions {
  readonly matchMode?: DomainTypes.MatchMode;
}

interface ConditionMatchesOptions {
  readonly condition: DomainTypes.FilterCondition;
  readonly getColumn: ColumnLookup;
  readonly note: DomainTypes.Note;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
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

interface ParsedFilterBase {
  readonly negated: boolean;
  readonly rawValue: string;
}

interface SortEntry {
  readonly note: DomainTypes.Note;
  readonly text: string;
  readonly value: number | undefined;
}

interface MarkTermMatchesOptions {
  readonly marks: Readonly<Record<string, readonly string[]>>;
  readonly normalized: boolean;
  readonly note: DomainTypes.Note;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly term: string;
}

interface MarkConditionOptions {
  readonly condition: DomainTypes.FilterCondition;
  readonly marks: Readonly<Record<string, readonly string[]>>;
  readonly normalized: boolean;
  readonly note: DomainTypes.Note;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface MarkAllConditionOptions {
  readonly condition: DomainTypes.FilterCondition;
  readonly marks: Readonly<Record<string, readonly string[]>>;
  readonly normalized: boolean;
  readonly note: DomainTypes.Note;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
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
  parseFilterBase = function parseFilterBase(
    normalized: string,
  ): ParsedFilterBase {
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
  parseFilterValues = function parseFilterValues(
    rawFilterValue: unknown,
    options: FilterOptions,
  ): readonly ParsedFilterValue[] {
    if (options.multiple === true) {
      return parseScalarFilters(rawFilterValue, options.normalizeFilterValue);
    }
    return [
      parseFilterValue(rawFilterValue, options.normalizeFilterValue),
    ].filter(({ value }) => value);
  },
  doesMatchPositiveFilters = function doesMatchPositiveFilters(
    positiveFilters: readonly ParsedFilterValue[],
    normalizedNoteValue: string,
    matchMode: DomainTypes.MatchMode,
  ): boolean {
    if (positiveFilters.length === 0) {
      return true;
    }
    return positiveFilters.some(({ value }) =>
      doesMatchSingleFilterValue(normalizedNoteValue, value, matchMode),
    );
  },
  doesMatchNegativeFilters = function doesMatchNegativeFilters(
    negativeFilters: readonly ParsedFilterValue[],
    normalizedNoteValue: string,
    matchMode: DomainTypes.MatchMode,
  ): boolean {
    return negativeFilters.every(
      ({ value }) =>
        !doesMatchSingleFilterValue(normalizedNoteValue, value, matchMode),
    );
  },
  doesMatchFilterValue = function doesMatchFilterValue(
    noteValue: string,
    rawFilterValue: unknown,
    options: FilterValueOptions = {},
  ): boolean {
    const filters = parseFilterValues(rawFilterValue, options);

    if (filters.length === 0) {
      return true;
    }

    {
      const normalizedNoteValue = noteValue.toLowerCase(),
        matchMode = options.matchMode ?? "includes",
        positiveFilters = filters.filter(({ negated }) => !negated);

      if (
        !doesMatchPositiveFilters(
          positiveFilters,
          normalizedNoteValue,
          matchMode,
        )
      ) {
        return false;
      }

      {
        const negativeFilters = filters.filter(({ negated }) => negated);

        return doesMatchNegativeFilters(
          negativeFilters,
          normalizedNoteValue,
          matchMode,
        );
      }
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
  doesConditionMatch = function doesConditionMatch({
    note,
    condition,
    searchColumns,
    getColumn,
  }: ConditionMatchesOptions): boolean {
    if (condition.field === "all") {
      return matchesSearchQuery(note, condition.value, searchColumns);
    }

    const column = getColumn(condition.field);

    if (!column) {
      return true;
    }

    if (column.isTags) {
      return doesMatchTagFilter(note, condition.value);
    }

    return doesMatchFilterValue(
      valueToString(note, column.key, getColumn),
      condition.value,
      {
        matchMode: column.matchMode,
        multiple: false,
        normalizeFilterValue: column.normalize,
      },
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

    if (decoded == undefined) {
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
  markTermMatches = function markTermMatches({
    marks,
    normalized,
    note,
    searchColumns,
    term,
  }: MarkTermMatchesOptions): void {
    for (const column of searchColumns) {
      if (!columnSearchMatches(note, column, term)) {
        continue;
      }

      addMark(marks, column.key, term);

      // Find asks for the normalised spelling too: `2300` finds
      // `2,300`, and a row tinted with no visible mark reads as a bug.
      // Filters keep their existing raw-term marks.
      if (!normalized || !column.normalize) {
        continue;
      }

      const normalizedTerm = column.normalize(term).trim();

      if (normalizedTerm && normalizedTerm !== term) {
        addMark(marks, column.key, normalizedTerm);
      }
    }
  },
  markAllCondition = function markAllCondition({
    condition,
    marks,
    normalized,
    note,
    searchColumns,
  }: MarkAllConditionOptions): void {
    const terms = condition.value.toLowerCase().split(/\s+/).filter(Boolean);

    for (const term of terms) {
      markTermMatches({ marks, normalized, note, searchColumns, term });
    }
  },
  markCondition = function markCondition({
    condition,
    marks,
    normalized,
    note,
    searchColumns,
  }: MarkConditionOptions): void {
    if (
      condition.negated ||
      !doesConditionMatch({
        condition,
        getColumn: getTableColumn,
        note,
        searchColumns,
      })
    ) {
      return;
    }

    if (condition.field !== "all") {
      addMark(marks, condition.field, condition.value);
      return;
    }

    markAllCondition({
      condition,
      marks,
      normalized,
      note,
      searchColumns,
    });
  },
  isMissingSortValue = function isMissingSortValue(
    value: number | undefined,
  ): boolean {
    return value == undefined || Number.isNaN(value);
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

    if (candidate == undefined || !candidate.sortable) {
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
      getColumn = makeColumnLookup(columns);

    return noteList.filter((note) => {
      const isMatches = (condition: DomainTypes.FilterCondition): boolean =>
        doesConditionMatch({ condition, getColumn, note, searchColumns });

      for (const list of groups.values()) {
        const positives = list.filter((condition) => !condition.negated);

        if (
          positives.length > 0 &&
          positives.every((condition) => !isMatches(condition))
        ) {
          return false;
        }

        for (const condition of list) {
          if (condition.negated && isMatches(condition)) {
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
      conditionList = conditions ?? [];

    for (const condition of conditionList) {
      markCondition({ condition, marks, normalized, note, searchColumns });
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
      collectionSortKey != undefined &&
      (sortKey == undefined || sortKey === collectionSortKey)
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
