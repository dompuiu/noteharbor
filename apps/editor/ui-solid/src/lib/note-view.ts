/* oxlint-disable eslint/max-lines -- Note view filtering, sorting, matching and marking helpers stay in one module for the table and picker. */
import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import tableFiltersModule from "./table-filters";
import textValue from "./text";

interface ViewOptions {
  readonly collectionId?: number;
  readonly collectionSortKey?: string;
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly conditions?: readonly DomainTypes.FilterCondition[];
  readonly searchColumns?: readonly DomainTypes.TableColumn[];
  readonly sortDirection?: DomainTypes.SortDirection;
  readonly sortKey?: string;
}

interface SortRow {
  readonly note: DomainTypes.Note;
  readonly text: string;
  readonly numeric: number | undefined;
}

interface FilterRow {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.TableColumn | undefined;
  readonly kind: "search" | "tags" | "column" | "always";
  readonly negated: boolean;
  readonly value: string;
  readonly valueNegated: boolean;
}

interface FilterRowOptions {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.TableColumn | undefined;
  readonly kind: FilterRow["kind"];
  readonly value: string;
  readonly valueNegated: boolean;
}

interface MatchContext {
  readonly getColumn: ColumnLookup;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface SortByColumnOptions {
  readonly direction: DomainTypes.SortDirection;
  readonly key: string;
  readonly lookup: ColumnLookup;
  readonly notes: readonly DomainTypes.Note[];
}

interface DefaultSortEntry {
  readonly id: number;
  readonly note: DomainTypes.Note;
  readonly order: number;
}

interface SortNotesBySortOptions {
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly direction?: DomainTypes.SortDirection;
  readonly key: string;
}

interface FilterNotesOptions {
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface AddMarksOptions {
  readonly condition: DomainTypes.FilterCondition;
  readonly note: DomainTypes.Note;
  readonly normalized?: boolean;
  readonly output: Readonly<Record<string, readonly string[] | undefined>>;
  readonly terms: readonly DomainTypes.TableColumn[];
}

interface MarksForNoteOptions {
  readonly normalized?: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

const { columnSearchMatches, getTableColumn, noteField } = tableColumnsModule,
  { makeCondition } = tableFiltersModule,
  filterFields = new Set<string>([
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
  collator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  }),
  tagNameCache = new WeakMap<object, readonly string[]>(),
  valueCache = new WeakMap<object, Map<string, string>>(),
  isFilterField = function isFilterField(
    value: string,
  ): value is DomainTypes.FilterField {
    return filterFields.has(value);
  },
  decodePart = function decodePart(value: string): string | undefined {
    try {
      return decodeURIComponent(value);
    } catch {
      return undefined;
    }
  },
  decodeConditionField = function decodeConditionField(
    rawField: string,
  ): DomainTypes.FilterField | undefined {
    const decoded = decodePart(rawField);
    if (decoded === undefined || !isFilterField(decoded)) {
      return undefined;
    }
    return decoded;
  },
  trimNegatedText = function trimNegatedText(decoded: string):
    | {
        readonly negated: boolean;
        readonly value: string;
      }
    | undefined {
    const isNegated = decoded.startsWith("!");
    let value = decoded;
    if (isNegated) {
      value = decoded.slice(1);
    }
    value = value.trim();
    if (value === "") {
      return undefined;
    }
    return { negated: isNegated, value };
  },
  stripNegation = function stripNegation(rawValue: string):
    | {
        readonly negated: boolean;
        readonly value: string;
      }
    | undefined {
    const decoded = decodePart(rawValue);
    if (decoded === undefined) {
      return undefined;
    }
    return trimNegatedText(decoded);
  },
  serializeConditions = function serializeConditions(
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
  ): string {
    return (conditions ?? [])
      .map((item) => {
        let mark = "";
        if (item.negated) {
          mark = "!";
        }
        return `${encodeURIComponent(item.field)}:${mark}${encodeURIComponent(item.value)}`;
      })
      .join(";");
  },
  parseConditionPart = function parseConditionPart(
    part: string,
  ): DomainTypes.FilterCondition | undefined {
    const colon = part.indexOf(":");
    if (colon <= 0) {
      return undefined;
    }
    {
      const field = decodeConditionField(part.slice(0, colon)),
        parsed = stripNegation(part.slice(colon + 1));
      if (field === undefined || parsed === undefined) {
        return undefined;
      }
      return makeCondition(field, parsed.value, parsed.negated);
    }
  },
  parseConditionsParameter = function parseConditionsParameter(
    raw: unknown,
  ): readonly DomainTypes.FilterCondition[] {
    const result: DomainTypes.FilterCondition[] = [],
      pieces = textValue(raw ?? "").split(";");
    for (const piece of pieces) {
      const parsed = parseConditionPart(piece);
      if (parsed !== undefined) {
        result.push(parsed);
      }
    }
    return result;
  },
  doesMatchTagCondition = function doesMatchTagCondition(
    item: DomainTypes.FilterCondition,
    loweredTagName: string,
  ): boolean {
    return (
      item.field === "tags" &&
      !item.negated &&
      item.value.toLowerCase() === loweredTagName
    );
  },
  hasTagCondition = function hasTagCondition(
    conditions: readonly DomainTypes.FilterCondition[],
    tagName: string,
  ): boolean {
    const lowered = tagName.toLowerCase();
    return conditions.some((item) => doesMatchTagCondition(item, lowered));
  },
  addTagCondition = function addTagCondition(
    conditions: readonly DomainTypes.FilterCondition[],
    tagName: string,
    { replace: isReplace = false }: { readonly replace?: boolean } = {},
  ): readonly DomainTypes.FilterCondition[] {
    let base = conditions;
    if (isReplace) {
      base = conditions.filter((item) => item.field !== "tags");
    }
    if (hasTagCondition(base, tagName)) {
      return base;
    }
    return [...base, makeCondition("tags", tagName)];
  },
  textFor = function textFor(
    note: DomainTypes.Note,
    key: string,
    lookup: ColumnLookup,
  ): string {
    if (lookup(key)?.isTags === true) {
      return note.tags.map((tag) => tag.name).join(", ");
    }
    return textValue(noteField(note, key) ?? "");
  },
  normalizedColumnText = function normalizedColumnText(
    column: DomainTypes.TableColumn,
    raw: string,
  ): string {
    if (column.normalize !== undefined) {
      return column.normalize(raw).toLowerCase();
    }
    return raw.toLowerCase();
  },
  normalizedTextFor = function normalizedTextFor(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
    lookup: ColumnLookup,
  ): string {
    const map = valueCache.get(note) ?? new Map<string, string>(),
      cached = map.get(column.key);
    valueCache.set(note, map);
    if (cached !== undefined) {
      return cached;
    }
    {
      const value = normalizedColumnText(
        column,
        textFor(note, column.key, lookup),
      );
      map.set(column.key, value);
      return value;
    }
  },
  parseTerms = function parseTerms(value: unknown): readonly string[] {
    return textValue(value ?? "")
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry !== "");
  },
  doesCatalogValueMatch = function doesCatalogValueMatch(
    candidate: string,
    needle: string,
    isPrefix: boolean,
  ): boolean {
    if (!candidate.startsWith(needle)) {
      return false;
    }
    if (isPrefix && /^[a-z]+$/u.test(needle)) {
      return true;
    }
    const next = candidate.charAt(needle.length);
    if (next === "") {
      return true;
    }
    return !/\d/u.test(next);
  },
  doesCatalogFamilyMatch = function doesCatalogFamilyMatch(
    candidate: string,
    needle: string,
  ): boolean {
    if (!needle || candidate === needle) {
      return true;
    }
    if (/^[a-z]+$/u.test(needle)) {
      return candidate.startsWith(needle);
    }
    return (
      candidate.length === needle.length + 1 &&
      candidate.startsWith(needle) &&
      /[a-z]/u.test(candidate.slice(-1))
    );
  },
  doesScalarMatch = function doesScalarMatch(
    candidate: string,
    needle: string,
    mode: DomainTypes.MatchMode,
  ): boolean {
    if (mode === "catalogPrefix") {
      return doesCatalogValueMatch(candidate, needle, true);
    }
    if (mode === "catalogFamily") {
      return doesCatalogFamilyMatch(candidate, needle);
    }
    if (mode === "startsWith") {
      return candidate.startsWith(needle);
    }
    return candidate.includes(needle);
  },
  parseColumnFilter = function parseColumnFilter(
    raw: string,
    normalize: DomainTypes.TableColumn["normalize"],
  ): { readonly negated: boolean; readonly value: string } {
    let text = raw.trim().toLowerCase(),
      isNegated = false;
    if (text.startsWith("!")) {
      isNegated = true;
      text = text.slice(1).trim();
    }
    if (normalize !== undefined) {
      text = normalize(text);
    }
    if (text === "") {
      return { negated: false, value: "" };
    }
    return { negated: isNegated, value: text };
  },
  nonEmptyKind = function nonEmptyKind(
    value: string,
    kind: FilterRow["kind"],
  ): FilterRow["kind"] {
    if (value === "") {
      return "always";
    }
    return kind;
  },
  makeFilterRow = function makeFilterRow(options: FilterRowOptions): FilterRow {
    return {
      condition: options.condition,
      field: options.field,
      kind: options.kind,
      negated: options.condition.negated,
      value: options.value,
      valueNegated: options.valueNegated,
    };
  },
  compileMissingFilter = function compileMissingFilter(
    condition: DomainTypes.FilterCondition,
    field: DomainTypes.TableColumn | undefined,
  ): FilterRow {
    return makeFilterRow({
      condition,
      field,
      kind: "always",
      value: "",
      valueNegated: false,
    });
  },
  compileTagFilter = function compileTagFilter(
    condition: DomainTypes.FilterCondition,
    field: DomainTypes.TableColumn,
  ): FilterRow {
    const value = condition.value.trim();
    return makeFilterRow({
      condition,
      field,
      kind: nonEmptyKind(value, "tags"),
      value,
      valueNegated: condition.negated,
    });
  },
  compileValueFilter = function compileValueFilter(
    condition: DomainTypes.FilterCondition,
    field: DomainTypes.TableColumn,
  ): FilterRow {
    const parsed = parseColumnFilter(condition.value, field.normalize);
    return makeFilterRow({
      condition,
      field,
      kind: nonEmptyKind(parsed.value, "column"),
      value: parsed.value,
      valueNegated: parsed.negated,
    });
  },
  compileColumnFilter = function compileColumnFilter(
    condition: DomainTypes.FilterCondition,
    lookup: ColumnLookup,
  ): FilterRow {
    const field = lookup(condition.field);
    if (field === undefined) {
      return compileMissingFilter(condition, field);
    }
    if (field.isTags) {
      return compileTagFilter(condition, field);
    }
    return compileValueFilter(condition, field);
  },
  compileFilter = function compileFilter(
    condition: DomainTypes.FilterCondition,
    lookup: ColumnLookup,
  ): FilterRow {
    if (condition.field === "all") {
      const value = condition.value.trim().toLowerCase();
      return makeFilterRow({
        condition,
        field: undefined,
        kind: nonEmptyKind(value, "search"),
        value,
        valueNegated: condition.negated,
      });
    }
    return compileColumnFilter(condition, lookup);
  },
  tagNames = function tagNames(note: DomainTypes.Note): readonly string[] {
    let names = tagNameCache.get(note);
    if (names === undefined) {
      names = note.tags.map((tag) => tag.name.trim().toLowerCase());
      tagNameCache.set(note, names);
    }
    return names;
  },
  doesSearchTermMatchColumn = function doesSearchTermMatchColumn(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
    term: string,
  ): boolean {
    let needle = term;
    if (column.normalize !== undefined) {
      needle = column.normalize(term).toLowerCase();
    }
    const raw = textFor(note, column.key, getTableColumn),
      value = normalizedColumnText(column, raw);
    return (
      value.includes(needle) ||
      (column.isTags && raw.toLowerCase().includes(needle))
    );
  },
  doesTermMatch = function doesTermMatch(
    note: DomainTypes.Note,
    columns: readonly DomainTypes.TableColumn[],
    term: string,
  ): boolean {
    return columns.some((column) =>
      doesSearchTermMatchColumn(note, column, term),
    );
  },
  doesSearchMatch = function doesSearchMatch(
    note: DomainTypes.Note,
    query: string,
    columns: readonly DomainTypes.TableColumn[],
  ): boolean {
    const terms = query.split(/\s+/u).filter((term) => term !== "");
    return terms.every((term) => doesTermMatch(note, columns, term));
  },
  hasTagWithPrefix = function hasTagWithPrefix(
    names: readonly string[],
    prefix: string,
  ): boolean {
    return names.some((name) => name.startsWith(prefix));
  },
  doesMatchTagTerms = function doesMatchTagTerms(
    note: DomainTypes.Note,
    value: string,
  ): boolean {
    const terms = parseTerms(value),
      names = tagNames(note);
    return terms.every((term) => hasTagWithPrefix(names, term));
  },
  doesColumnRowMatch = function doesColumnRowMatch(
    note: DomainTypes.Note,
    row: FilterRow,
    context: MatchContext,
  ): boolean {
    if (row.field === undefined) {
      return true;
    }
    const value = normalizedTextFor(note, row.field, context.getColumn),
      isMatched = doesScalarMatch(value, row.value, row.field.matchMode);
    if (row.valueNegated) {
      return !isMatched;
    }
    return isMatched;
  },
  doesFilterRowMatch = function doesFilterRowMatch(
    note: DomainTypes.Note,
    row: FilterRow,
    context: MatchContext,
  ): boolean {
    if (row.kind === "always") {
      return true;
    }
    if (row.kind === "search") {
      return doesSearchMatch(note, row.value, context.searchColumns);
    }
    if (row.kind === "tags") {
      return doesMatchTagTerms(note, row.value);
    }
    return doesColumnRowMatch(note, row, context);
  },
  makeMatchContext = function makeMatchContext(options: {
    readonly getColumn?: ColumnLookup;
    readonly searchColumns?: readonly DomainTypes.TableColumn[];
  }): MatchContext {
    return {
      getColumn: options.getColumn ?? getTableColumn,
      searchColumns: options.searchColumns ?? tableColumnsModule.dataColumns,
    };
  },
  doesConditionMatch = function doesConditionMatch(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    options: {
      readonly getColumn?: (key: string) => DomainTypes.TableColumn | undefined;
      readonly searchColumns?: readonly DomainTypes.TableColumn[];
    } = {},
  ): boolean {
    const context = makeMatchContext(options);
    return doesFilterRowMatch(
      note,
      compileFilter(condition, context.getColumn),
      context,
    );
  },
  makeColumnLookup = function makeColumnLookup(
    columns: readonly DomainTypes.TableColumn[] | undefined,
  ): ColumnLookup {
    if (columns === undefined) {
      return getTableColumn;
    }
    const byKey = new Map<string, DomainTypes.TableColumn>(
      columns.map((column) => [column.key, column]),
    );
    return (key: string): DomainTypes.TableColumn | undefined => byKey.get(key);
  },
  compileFilterGroups = function compileFilterGroups(
    conditions: readonly DomainTypes.FilterCondition[],
    context: MatchContext,
  ): readonly (readonly FilterRow[])[] {
    const rows = conditions
        .map((condition) => compileFilter(condition, context.getColumn))
        .filter((row) => row.kind !== "always"),
      groups = new Map<DomainTypes.FilterField, FilterRow[]>();
    for (const row of rows) {
      const { field } = row.condition,
        fieldRows = groups.get(field) ?? [];
      fieldRows.push(row);
      groups.set(field, fieldRows);
    }
    return groups.values().toArray();
  },
  doesGroupMatch = function doesGroupMatch(
    note: DomainTypes.Note,
    group: readonly FilterRow[],
    context: MatchContext,
  ): boolean {
    const positiveRows = group.filter((row) => !row.negated),
      negativeRows = group.filter((row) => row.negated);
    if (
      positiveRows.length > 0 &&
      positiveRows.every((row) => !doesFilterRowMatch(note, row, context))
    ) {
      return false;
    }
    return negativeRows.every((row) => !doesFilterRowMatch(note, row, context));
  },
  doesNoteMatch = function doesNoteMatch(
    note: DomainTypes.Note,
    groups: readonly (readonly FilterRow[])[],
    context: MatchContext,
  ): boolean {
    return groups.every((group) => doesGroupMatch(note, group, context));
  },
  filterNotesByConditions = function filterNotesByConditions(
    notes: readonly DomainTypes.Note[],
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
    { columns, searchColumns }: FilterNotesOptions,
  ): readonly DomainTypes.Note[] {
    if (conditions === undefined || conditions.length === 0) {
      return notes;
    }
    const context: MatchContext = {
        getColumn: makeColumnLookup(columns),
        searchColumns,
      },
      groups = compileFilterGroups(conditions, context);
    if (groups.length === 0) {
      return notes;
    }
    return notes.filter((note) => doesNoteMatch(note, groups, context));
  },
  noteOrderValue = function noteOrderValue(note: DomainTypes.Note): number {
    const value = Number(note.display_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  collectionOrder = function collectionOrder(note: DomainTypes.Note): number {
    const value = Number(note.collection_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  applySortDirection = function applySortDirection(
    order: number,
    direction: DomainTypes.SortDirection,
  ): number {
    if (direction === "asc") {
      return order;
    }
    return -order;
  },
  sortByCollection = function sortByCollection(
    notes: readonly DomainTypes.Note[],
    direction: DomainTypes.SortDirection,
  ): readonly DomainTypes.Note[] {
    return notes.toSorted((left, right) => {
      const first = collectionOrder(left),
        second = collectionOrder(right);
      if (first !== second) {
        return applySortDirection(first - second, direction);
      }
      return noteOrderValue(left) - noteOrderValue(right) || left.id - right.id;
    });
  },
  isMissingSortValue = function isMissingSortValue(
    value: number | undefined,
  ): boolean {
    return value === undefined || Number.isNaN(value);
  },
  compareTextDirection = function compareTextDirection(
    leftText: string,
    rightText: string,
    direction: DomainTypes.SortDirection,
  ): number {
    return applySortDirection(collator.compare(leftText, rightText), direction);
  },
  compareMissingSortValues = function compareMissingSortValues(
    left: SortRow,
    right: SortRow,
    direction: DomainTypes.SortDirection,
  ): number | undefined {
    const isLeftMissing = isMissingSortValue(left.numeric),
      isRightMissing = isMissingSortValue(right.numeric);
    if (isLeftMissing && isRightMissing) {
      return compareTextDirection(left.text, right.text, direction);
    }
    if (isLeftMissing) {
      return 1;
    }
    if (isRightMissing) {
      return -1;
    }
    return undefined;
  },
  compareResolvedSortRows = function compareResolvedSortRows(
    left: SortRow,
    right: SortRow,
    direction: DomainTypes.SortDirection,
  ): number {
    let order = 0;
    if (left.numeric === right.numeric) {
      order = collator.compare(left.text, right.text);
    } else {
      order = Number(left.numeric) - Number(right.numeric);
    }
    return applySortDirection(order, direction);
  },
  compareRows = function compareRows(
    left: SortRow,
    right: SortRow,
    direction: DomainTypes.SortDirection,
  ): number {
    const missing = compareMissingSortValues(left, right, direction);
    if (missing !== undefined) {
      return missing;
    }
    return compareResolvedSortRows(left, right, direction);
  },
  resolveSortValue = function resolveSortValue(
    sortValue: DomainTypes.TableColumn["sortValue"],
    note: DomainTypes.Note,
  ): number | undefined {
    if (sortValue !== undefined) {
      return sortValue(note);
    }
    return undefined;
  },
  decorateSortRow = function decorateSortRow(
    note: DomainTypes.Note,
    options: SortByColumnOptions,
  ): SortRow {
    return {
      note,
      numeric: resolveSortValue(options.lookup(options.key)?.sortValue, note),
      text: textFor(note, options.key, options.lookup).toLowerCase(),
    };
  },
  sortByColumn = function sortByColumn(
    options: SortByColumnOptions,
  ): readonly DomainTypes.Note[] {
    const rows = options.notes.map((note) => decorateSortRow(note, options));
    return rows
      .toSorted((left, right) => compareRows(left, right, options.direction))
      .map((entry) => entry.note);
  },
  resolveSortKey = function resolveSortKey(
    key: string,
    lookup: ColumnLookup,
  ): string {
    if (lookup(key)?.sortable === true) {
      return key;
    }
    return tableColumnsModule.defaultSortKey;
  },
  resolveSortDirection = function resolveSortDirection(
    direction: DomainTypes.SortDirection,
  ): DomainTypes.SortDirection {
    if (direction === "desc") {
      return "desc";
    }
    return "asc";
  },
  toDefaultSortEntry = function toDefaultSortEntry(
    note: DomainTypes.Note,
  ): DefaultSortEntry {
    return {
      id: note.id,
      note,
      order: noteOrderValue(note),
    };
  },
  defaultSortEntryComparator = function defaultSortEntryComparator(
    direction: DomainTypes.SortDirection,
  ): (left: DefaultSortEntry, right: DefaultSortEntry) => number {
    return function compareDefaultEntries(
      left: DefaultSortEntry,
      right: DefaultSortEntry,
    ): number {
      const order = left.order - right.order || left.id - right.id;
      return applySortDirection(order, direction);
    };
  },
  sortDefaultNotes = function sortDefaultNotes(
    notes: readonly DomainTypes.Note[],
    direction: DomainTypes.SortDirection,
  ): readonly DomainTypes.Note[] {
    const entries = notes.map((note) => toDefaultSortEntry(note));
    return entries
      .toSorted(defaultSortEntryComparator(direction))
      .map((entry): DomainTypes.Note => entry.note);
  },
  sortNotesBySort = function sortNotesBySort(
    notes: readonly DomainTypes.Note[],
    { columns, direction = "asc", key }: SortNotesBySortOptions,
  ): readonly DomainTypes.Note[] {
    const lookup = makeColumnLookup(columns),
      sortKey = resolveSortKey(key, lookup),
      sortDirection = resolveSortDirection(direction);
    if (sortKey === tableColumnsModule.defaultSortKey) {
      return sortDefaultNotes(notes, sortDirection);
    }
    return sortByColumn({
      direction: sortDirection,
      key: sortKey,
      lookup,
      notes,
    });
  },
  scopeNotes = function scopeNotes(
    notes: readonly DomainTypes.Note[],
    collectionId: number | undefined,
  ): readonly DomainTypes.Note[] {
    if (collectionId === undefined) {
      return notes;
    }
    return notes.filter((note) => note.collection_id === collectionId);
  },
  sortViewedNotes = function sortViewedNotes(
    notes: readonly DomainTypes.Note[],
    options: ViewOptions,
  ): readonly DomainTypes.Note[] {
    if (
      options.collectionSortKey !== undefined &&
      (options.sortKey === undefined ||
        options.sortKey === options.collectionSortKey)
    ) {
      return sortByCollection(notes, options.sortDirection ?? "asc");
    }
    return sortNotesBySort(notes, {
      columns: options.columns,
      direction: options.sortDirection,
      key: options.sortKey ?? tableColumnsModule.defaultSortKey,
    });
  },
  applyNoteView = function applyNoteView(
    notes: readonly DomainTypes.Note[],
    options: ViewOptions = {},
  ): readonly DomainTypes.Note[] {
    const {
        collectionId,
        conditions = [],
        searchColumns = tableColumnsModule.dataColumns,
      } = options,
      filtered = filterNotesByConditions(
        scopeNotes(notes, collectionId),
        conditions,
        { columns: options.columns, searchColumns },
      );
    return sortViewedNotes(filtered, options);
  },
  addMark = function addMark(
    output: Readonly<Record<string, readonly string[] | undefined>>,
    key: string,
    term: string,
  ): void {
    const current = output[key],
      list = current ?? [];
    if (!list.includes(term)) {
      Reflect.set(output, key, [...list, term]);
    }
  },
  matchingColumnsFor = function matchingColumnsFor(
    note: DomainTypes.Note,
    terms: readonly DomainTypes.TableColumn[],
    term: string,
  ): readonly DomainTypes.TableColumn[] {
    return terms.filter((column) => columnSearchMatches(note, column, term));
  },
  addNormalizedMark = function addNormalizedMark(
    options: Readonly<AddMarksOptions>,
    column: DomainTypes.TableColumn,
    term: string,
  ): void {
    if (options.normalized !== true || column.normalize === undefined) {
      return;
    }
    const normalizedTerm = column.normalize(term).trim();
    if (normalizedTerm !== "" && normalizedTerm !== term) {
      addMark(options.output, column.key, normalizedTerm);
    }
  },
  addSearchMarks = function addSearchMarks(options: AddMarksOptions): void {
    const termsToMark = options.condition.value
      .toLowerCase()
      .split(/\s+/u)
      .filter((term) => term !== "");
    for (const term of termsToMark) {
      const matchingColumns = matchingColumnsFor(
        options.note,
        options.terms,
        term,
      );
      for (const column of matchingColumns) {
        addMark(options.output, column.key, term);
        addNormalizedMark(options, column, term);
      }
    }
  },
  addMarks = function addMarks(options: AddMarksOptions): void {
    const { condition, note, output, terms } = options;
    if (
      condition.negated ||
      !doesConditionMatch(note, condition, { searchColumns: terms })
    ) {
      return;
    }
    if (condition.field !== "all") {
      addMark(output, condition.field, condition.value);
      return;
    }
    addSearchMarks(options);
  },
  marksForNote = function marksForNote(
    note: DomainTypes.Note,
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
    { normalized = false, searchColumns }: MarksForNoteOptions,
  ): Record<string, readonly string[]> {
    const output: Record<string, string[]> = {};
    if (conditions !== undefined) {
      for (const condition of conditions) {
        addMarks({
          condition,
          normalized,
          note,
          output,
          terms: searchColumns,
        });
      }
    }
    return output;
  },
  noteViewModule = {
    addTagCondition,
    applyNoteView,
    doesConditionMatch,
    filterNotesByConditions,
    marksForNote,
    noteOrderValue,
    parseConditionsParam: parseConditionsParameter,
    serializeConditions,
    sortNotesBySort,
  };

export default noteViewModule;
