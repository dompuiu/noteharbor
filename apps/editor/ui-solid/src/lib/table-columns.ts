/* oxlint-disable eslint/max-lines -- Column catalog, parsing, search and layout helpers stay in one module for the table model. */
import type DomainTypes from "../types/domain";
import textValue from "./text";

interface DateParts {
  readonly day: string;
  readonly month: string;
  readonly year: string;
}

interface SearchTerm {
  readonly needle: string;
}

interface CompiledSearch {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly terms: readonly SearchTerm[];
}

interface FlexibleColumnWidthOptions {
  readonly column: Readonly<Pick<DomainTypes.TableColumn, "width">>;
  readonly columnCount: number;
  readonly index: number;
  readonly remaining: number;
  readonly totalAvailable: number;
  readonly weightTotal: number;
}

interface FlexibleColumnWidthsOptions {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly remaining: number;
  readonly weightTotal: number;
  readonly widths: Readonly<Record<string, number>>;
}

const monthFirstDatePattern =
    /^(?<month>\d{1,2})\/(?<day>\d{1,2})\/(?<year>\d{4})$/u,
  isoDatePattern = /^(?<year>\d{4})-(?<month>\d{1,2})-(?<day>\d{1,2})$/u,
  yearOnlyPattern = /^\d{4}$/u,
  denominationPattern = /^(?<amount>\d[\d.,]*)\s*(?<unit>.*)$/u,
  gradePattern = /(?<grade>\d+(?:\.\d+)?)/u,
  amountFilterPattern =
    /^(?<integer>\d[\d,]*)(?<decimal>\.\d+)?(?<suffix>.*)$/u,
  searchCache = new WeakMap<object, Map<string, string>>(),
  dateYearWeight = 10_000,
  dateMonthWeight = 100,
  yearOnlyDateSuffix = 101,
  maxDateMonth = 12,
  maxDateDay = 31,
  baniPerLeu = 100,
  digitGroupSize = 3,
  uncGradeMin = 65,
  choiceGradeMin = 50,
  columnBits: Omit<DomainTypes.TableColumn, "key" | "label"> = {
    align: "left",
    filterable: true,
    hideable: true,
    isTags: false,
    kind: "data",
    matchMode: "includes",
    multiple: false,
    normalize: undefined,
    slideshowFilter: true,
    sortValue: undefined,
    sortable: true,
    sticky: false,
    width: undefined,
  },
  fixedColumnBits: Omit<DomainTypes.TableColumn, "key" | "label"> = {
    align: "center",
    filterable: false,
    hideable: false,
    isTags: false,
    kind: "data",
    matchMode: undefined,
    multiple: false,
    normalize: undefined,
    slideshowFilter: false,
    sortable: false,
    sticky: true,
    width: 0,
  },
  formatAmount = function formatAmount(value: string): string {
    let output = "",
      digits = 0;
    for (let index = value.length - 1; index >= 0; index -= 1) {
      output = value[index] + output;
      digits += 1;
      if (digits % digitGroupSize === 0 && index > 0) {
        output = `,${output}`;
      }
    }
    return output;
  },
  normalizeAmountFilter = function normalizeAmountFilter(
    raw: string | undefined,
  ): string {
    const trimmed = (raw ?? "").trim(),
      match = amountFilterPattern.exec(trimmed);
    if (!match) {
      return trimmed;
    }
    {
      const whole = (match.groups?.integer ?? "").replaceAll(",", ""),
        decimal = match.groups?.decimal ?? "",
        suffix = match.groups?.suffix ?? "";
      return `${formatAmount(whole)}${decimal}${suffix}`;
    }
  },
  extractDateParts = function extractDateParts(
    raw: string,
  ): DateParts | undefined {
    const match = monthFirstDatePattern.exec(raw) ?? isoDatePattern.exec(raw),
      groups = match?.groups;
    if (groups === undefined) {
      return undefined;
    }
    return { day: groups.day, month: groups.month, year: groups.year };
  },
  formatDateParts = function formatDateParts(
    parts: DateParts,
  ): number | undefined {
    const month = Number(parts.month),
      day = Number(parts.day);
    if (month < 1 || month > maxDateMonth || day < 1 || day > maxDateDay) {
      return undefined;
    }
    return Number(parts.year) * dateYearWeight + month * dateMonthWeight + day;
  },
  formatDateText = function formatDateText(raw: string): number | undefined {
    const parts = extractDateParts(raw);
    if (parts === undefined) {
      return undefined;
    }
    return formatDateParts(parts);
  },
  parseDate = function parseDate(
    value: string | undefined,
  ): number | undefined {
    const raw = (value ?? "").trim();
    if (raw === "") {
      return undefined;
    }
    if (yearOnlyPattern.test(raw)) {
      return Number(raw) * dateYearWeight + yearOnlyDateSuffix;
    }
    return formatDateText(raw);
  },
  unitFactor = function unitFactor(unit: string): number {
    const lowered = unit.trim().toLowerCase();
    if (lowered.startsWith("leu") || lowered.startsWith("lei")) {
      return baniPerLeu;
    }
    return 1;
  },
  parseAmount = function parseAmount(
    value: string | undefined,
  ): number | undefined {
    const found = denominationPattern.exec((value ?? "").trim());
    if (!found) {
      return undefined;
    }
    {
      const amount = Number((found.groups?.amount ?? "").replaceAll(",", ""));
      if (!Number.isFinite(amount)) {
        return undefined;
      }
      return amount * unitFactor(found.groups?.unit ?? "");
    }
  },
  parseGrade = function parseGrade(
    value: string | undefined,
  ): number | undefined {
    const found = gradePattern.exec(value ?? "");
    if (!found) {
      return undefined;
    }
    {
      const parsed = Number(found.groups?.grade ?? "");
      if (Number.isFinite(parsed)) {
        return parsed;
      }
      return undefined;
    }
  },
  tierOf = function tierOf(
    value: string | undefined,
  ): "none" | "unc" | "choice" | "circulated" {
    const grade = parseGrade(value);
    if (grade === undefined) {
      return "none";
    }
    if (grade >= uncGradeMin) {
      return "unc";
    }
    if (grade >= choiceGradeMin) {
      return "choice";
    }
    return "circulated";
  },
  makeDataColumn = function makeDataColumn(
    key: string,
    label: string,
    extra: Partial<DomainTypes.TableColumn> = {},
  ): DomainTypes.TableColumn {
    return { ...columnBits, key, label, ...extra };
  },
  fixedColumn = function fixedColumn(
    key: string,
    label: string,
    extra: Partial<DomainTypes.TableColumn>,
  ): DomainTypes.TableColumn {
    return { ...fixedColumnBits, key, label, ...extra };
  },
  tableColumns: readonly DomainTypes.TableColumn[] = [
    fixedColumn("reorder", "", { kind: "reorder", sticky: true, width: 24 }),
    fixedColumn("selection", "", { kind: "selection", width: 44 }),
    fixedColumn("id", "#", {
      align: "right",
      hideable: true,
      kind: "order",
      sortable: true,
      width: 48,
    }),
    fixedColumn("thumbnail", "Front", {
      hideable: false,
      kind: "thumbnail",
      width: 68,
    }),
    makeDataColumn("catalog_number", "Catalog #", {
      hideable: false,
      matchMode: "catalogPrefix",
      multiple: true,
      sticky: true,
      width: 116,
    }),
    makeDataColumn("denomination", "Denomination", {
      multiple: true,
      normalize: normalizeAmountFilter,
      sortValue: (note) => parseAmount(note.denomination),
      width: 200,
    }),
    makeDataColumn("issue_date", "Date", {
      multiple: true,
      sortValue: (note) => parseDate(note.issue_date),
      width: 110,
    }),
    makeDataColumn("grading_company", "Company", { width: 96 }),
    makeDataColumn("grade", "Grade", {
      multiple: true,
      sortValue: (note) => parseGrade(note.grade),
      width: 110,
    }),
    makeDataColumn("serial", "Serial", { width: 132 }),
    makeDataColumn("tags", "Tags", { isTags: true, width: 180 }),
    {
      ...fixedColumn("actions", "ACTIONS", {
        kind: "actions",
        sticky: false,
        width: 54,
      }),
      pin: "end",
    },
  ],
  lookup = new Map(tableColumns.map((column) => [column.key, column])),
  dataColumns = tableColumns.filter((column) => column.kind === "data"),
  hideableColumns = tableColumns.filter((column) => column.hideable),
  hideableDataColumns = hideableColumns.filter(
    (column) => column.kind === "data",
  ),
  sortableColumns = tableColumns.filter((column) => column.sortable),
  validSortKeys = new Set(sortableColumns.map((column) => column.key)),
  defaultSortKey = "id",
  tagsColumnKey = "tags",
  slideshowFilterKeys = tableColumns
    .filter((column) => column.slideshowFilter)
    .map((column) => column.key),
  columnsVisibleIn = function columnsVisibleIn(
    columns: readonly DomainTypes.TableColumn[],
    keys: readonly string[],
  ): readonly DomainTypes.TableColumn[] {
    return columns.filter(
      (column) => !column.hideable || keys.includes(column.key),
    );
  },
  searchColumnsFor = function searchColumnsFor(
    keys: readonly string[],
  ): readonly DomainTypes.TableColumn[] {
    return columnsVisibleIn(dataColumns, keys);
  },
  noteField = function noteField(note: DomainTypes.Note, key: string): unknown {
    return Reflect.get(note, key);
  },
  rawSearchValue = function rawSearchValue(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
  ): string {
    if (column.isTags) {
      return note.tags.map((tag) => tag.name.trim()).join(" ");
    }
    return textValue(noteField(note, column.key) ?? "");
  },
  normalizedSearchValue = function normalizedSearchValue(
    column: DomainTypes.TableColumn,
    raw: string,
  ): string {
    if (column.normalize) {
      return column.normalize(raw).toLowerCase();
    }
    return raw.toLowerCase();
  },
  searchBlobFor = function searchBlobFor(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
  ): string {
    const cache = searchCache.get(note) ?? new Map<string, string>(),
      cached = cache.get(column.key);
    searchCache.set(note, cache);
    if (cached !== undefined) {
      return cached;
    }
    {
      const value = normalizedSearchValue(column, rawSearchValue(note, column));
      cache.set(column.key, value);
      return value;
    }
  },
  queryTerms = function queryTerms(query?: string): readonly SearchTerm[] {
    const trimmed = (query ?? "").trim().toLowerCase();
    if (trimmed === "") {
      return [];
    }
    return trimmed.split(/\s+/u).map((needle) => ({ needle }));
  },
  compileSearchQuery = function compileSearchQuery(
    query?: string,
    columns: readonly DomainTypes.TableColumn[] = dataColumns,
  ): CompiledSearch {
    return { columns, terms: queryTerms(query) };
  },
  doesColumnMatch = function doesColumnMatch(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
    term: SearchTerm,
  ): boolean {
    let { needle } = term;
    if (column.normalize) {
      needle = column.normalize(needle).toLowerCase();
    }
    return searchBlobFor(note, column).includes(needle);
  },
  doesTermMatch = function doesTermMatch(
    note: DomainTypes.Note,
    query: CompiledSearch,
    term: SearchTerm,
  ): boolean {
    const { columns } = query;
    return columns.some((column) => doesColumnMatch(note, column, term));
  },
  doesMatchCompiledSearchQuery = function doesMatchCompiledSearchQuery(
    note: DomainTypes.Note,
    query: CompiledSearch,
  ): boolean {
    if (query.terms.length === 0) {
      return true;
    }
    return query.terms.every((term) => doesTermMatch(note, query, term));
  },
  doesMatchSearchQuery = function doesMatchSearchQuery(
    note: DomainTypes.Note,
    query?: string,
    columns: readonly DomainTypes.TableColumn[] = dataColumns,
  ): boolean {
    return doesMatchCompiledSearchQuery(
      note,
      compileSearchQuery(query, columns),
    );
  },
  doesColumnSearchMatches = function doesColumnSearchMatches(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
    term: string | undefined,
  ): boolean {
    const needle = (term ?? "").trim().toLowerCase();
    if (needle === "") {
      return false;
    }
    let normalized = needle;
    if (column.normalize) {
      normalized = column.normalize(needle).toLowerCase();
    }
    return searchBlobFor(note, column).includes(normalized);
  },
  flexibleColumnWidth = function flexibleColumnWidth(
    options: FlexibleColumnWidthOptions,
  ): number {
    if (options.index === options.columnCount - 1) {
      return options.remaining;
    }
    if (options.weightTotal > 0) {
      return (
        (options.totalAvailable * (options.column.width ?? 0)) /
        options.weightTotal
      );
    }
    return options.totalAvailable / options.columnCount;
  },
  assignFixedWidths = function assignFixedWidths(
    widths: Readonly<Record<string, number>>,
    columns: readonly DomainTypes.TableColumn[],
  ): void {
    for (const column of columns) {
      if (column.kind !== "data") {
        Reflect.set(widths, column.key, column.width ?? 0);
      }
    }
  },
  assignFlexibleWidths = function assignFlexibleWidths(
    options: FlexibleColumnWidthsOptions,
  ): void {
    let left = options.remaining;
    for (const [index, column] of options.columns.entries()) {
      const width = flexibleColumnWidth({
        column,
        columnCount: options.columns.length,
        index,
        remaining: left,
        totalAvailable: options.remaining,
        weightTotal: options.weightTotal,
      });
      Reflect.set(options.widths, column.key, Math.max(0, width));
      left -= width;
    }
  },
  columnsWeight = function columnsWeight(
    columns: readonly DomainTypes.TableColumn[],
  ): number {
    return columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
  },
  widthOf = function widthOf(
    columns: readonly DomainTypes.TableColumn[],
    tableWidth: number,
    reserved: number,
  ): Record<string, number> {
    const result: Record<string, number> = {},
      fixed = columns.filter((column) => column.kind !== "data"),
      flexible = columns.filter((column) => column.kind === "data"),
      remaining = Math.max(0, tableWidth - reserved - columnsWeight(fixed)),
      weight = columnsWeight(flexible);
    assignFixedWidths(result, fixed);
    assignFlexibleWidths({
      columns: flexible,
      remaining,
      weightTotal: weight,
      widths: result,
    });
    return result;
  },
  widthForColumn = function widthForColumn(
    widths: Readonly<Record<string, number | undefined>>,
    column: DomainTypes.TableColumn,
  ): number {
    const width = widths[column.key];
    if (width !== undefined) {
      return width;
    }
    return column.width ?? 0;
  },
  leftOffsets = function leftOffsets(
    columns: readonly DomainTypes.TableColumn[],
    widths: Readonly<Record<string, number>>,
  ): Record<string, number> {
    const offsets: Record<string, number> = {},
      stickyColumns = columns.filter((column) => column.sticky);
    let left = 0;
    for (const column of stickyColumns) {
      offsets[column.key] = left;
      left += widthForColumn(widths, column);
    }
    return offsets;
  },
  rightOffsets = function rightOffsets(
    columns: readonly DomainTypes.TableColumn[],
    widths: Readonly<Record<string, number>>,
  ): Record<string, number> {
    const offsets: Record<string, number> = {},
      endColumns = columns.filter((column) => column.pin === "end");
    let right = 0;
    for (const column of endColumns.toReversed()) {
      offsets[column.key] = right;
      right += widthForColumn(widths, column);
    }
    return offsets;
  },
  lastStickyKey = function lastStickyKey(
    columns: readonly DomainTypes.TableColumn[],
  ): string | undefined {
    for (let index = columns.length - 1; index >= 0; index -= 1) {
      if (columns[index].sticky) {
        return columns[index].key;
      }
    }
    return undefined;
  },
  firstPinnedEndKey = function firstPinnedEndKey(
    columns: readonly DomainTypes.TableColumn[],
  ): string | undefined {
    return columns.find((column) => column.pin === "end")?.key;
  },
  tableColumnsModule = {
    columnSearchMatches: doesColumnSearchMatches,
    columnsVisibleIn,
    compileSearchQuery,
    dataColumns,
    defaultSortKey,
    doesMatchCompiledSearchQuery,
    filterColumnKeys: tableColumns
      .filter((column) => column.filterable)
      .map((column) => column.key),
    firstPinnedEndKey,
    getTableColumn: (key: string): DomainTypes.TableColumn | undefined =>
      lookup.get(key),
    gradeTier: tierOf,
    hideableColumnKeys: hideableColumns.map((column) => column.key),
    hideableColumns,
    hideableDataColumns,
    lastStickyKey,
    matchesSearchQuery: doesMatchSearchQuery,
    normalizeDenominationFilterValue: normalizeAmountFilter,
    noteField,
    parseDenominationValue: parseAmount,
    parseGradeValue: parseGrade,
    parseNoteDate: parseDate,
    searchColumnKeys: dataColumns.map((column) => column.key),
    searchColumnsFor,
    slideshowFilterKeys,
    sortableColumnKeys: sortableColumns.map((column) => column.key),
    stickyOffsets: leftOffsets,
    stickyRightOffsets: rightOffsets,
    tableColumnWidths: widthOf,
    tableColumns,
    tagsColumnKey,
    validSortKeys,
  };

export default tableColumnsModule;
