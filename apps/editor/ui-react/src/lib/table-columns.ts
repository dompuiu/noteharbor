// The Table screen's column model. Every column the table renders — including
// The non-data ones — is described once here, so filtering, sorting, slideshow
// Context, rendering and (later) sizing/pinning all read the same list instead
// Of keeping parallel key lists.
//
// The model is applied at HEAD: the table renders from this list, and
// Filtering, sorting, alignment, sizing, sticky pinning and the column picker
// All read the metadata below instead of keeping parallel key lists.
//
// `width` is exact for the non-data control columns (drag handle, selection,
// Display order, thumbnail, row actions). For a data column it is the flex
// Weight: tableColumnWidths() shares the viewport leftover between the data
// Columns in those proportions, so only the control columns are fixed.

import type DomainTypes from "../types/domain";
import textValue from "./text";

// ── Sort values ──────────────────────────────────────────────────────────
// Filters and search read the printed text, but ordering must not: `1917`
// And `01/01/1917` are the same year yet compare as unrelated strings, and
// `1,000 Lei` sorts before `100 Lei`. A column that reads as a number or a
// Date declares `sortValue`, and the table orders on that instead of on the
// Rendered string. Null means "cannot be read" and always sorts last, so a
// Missing field never floats to the top of a view labelled "sorted by date".

const MONTH_FIRST_DATE = /^(?<month>\d{1,2})\/(?<day>\d{1,2})\/(?<year>\d{4})$/,
  ISO_DATE = /^(?<year>\d{4})-(?<month>\d{1,2})-(?<day>\d{1,2})$/,
  YEAR_ONLY = /^\d{4}$/,
  DATE_YEAR_WEIGHT = 10_000,
  DATE_MONTH_WEIGHT = 100,
  YEAR_ONLY_DATE_SUFFIX = 101,
  DATE_MAX_MONTH = 12,
  DATE_MAX_DAY = 31,
  BANI_PER_LEU = 100,
  UNCIRCULATED_GRADE_MIN = 65,
  CHOICE_GRADE_MIN = 50,
  DENOMINATION_PATTERN = /^(?<amount>\d[\d.,]*)\s*(?<unit>.*)$/,
  GRADE_NUMBER = /(?<grade>\d+(?:\.\d+)?)/,
  addThousandsSeparators = function addThousandsSeparators(
    value: string,
  ): string {
    return value.replaceAll(/\B(?=(?:\d{3})+(?!\d))/g, ",");
  },
  // Denominations are stored with thousands separators (`$1,000`), so a filter
  // Typed as `1000` has to be normalised before it can match.
  normalizeDenominationFilterValue = function normalizeDenominationFilterValue(
    value?: string,
  ): string {
    const trimmed = (value ?? "").trim(),
      match = /^(?<integer>\d[\d,]*)(?<decimal>\.\d+)?(?<suffix>.*)$/.exec(
        trimmed,
      );
    if (!match) {
      return trimmed;
    }

    {
      const [, rawIntegerPart, decimalPart = "", suffix = ""] = match,
        integerDigits = rawIntegerPart.replaceAll(",", "");
      if (!/^\d+$/.test(integerDigits)) {
        return trimmed;
      }

      return `${addThousandsSeparators(integerDigits)}${decimalPart}${suffix}`;
    }
  },
  // Returns a YYYYMMDD-shaped number. The stored dates are month-first
  // (`12/21/1938`, `05/13/1893`), so the first group is the month. A year-only
  // Value is a year, not a missing date: it sorts as the first day of that
  // Year instead of being pushed to the end of the list.
  extractDateParts = function extractDateParts(
    raw: string,
  ): { day: string; month: string; year: string } | undefined {
    const match = MONTH_FIRST_DATE.exec(raw) ?? ISO_DATE.exec(raw);

    if (!match?.groups) {
      return undefined;
    }

    return {
      day: match.groups.day,
      month: match.groups.month,
      year: match.groups.year,
    };
  },
  formatParsedDate = function formatParsedDate(parts: {
    readonly day: string;
    readonly month: string;
    readonly year: string;
  }): number | undefined {
    const monthNumber = Number(parts.month),
      dayNumber = Number(parts.day);

    if (
      monthNumber < 1 ||
      monthNumber > DATE_MAX_MONTH ||
      dayNumber < 1 ||
      dayNumber > DATE_MAX_DAY
    ) {
      return undefined;
    }

    return (
      Number(parts.year) * DATE_YEAR_WEIGHT +
      monthNumber * DATE_MONTH_WEIGHT +
      dayNumber
    );
  },
  parseNoteDate = function parseNoteDate(value?: string): number | undefined {
    const raw = (value ?? "").trim(),
      parts = extractDateParts(raw);

    if (!raw) {
      return undefined;
    }

    if (YEAR_ONLY.test(raw)) {
      return Number(raw) * DATE_YEAR_WEIGHT + YEAR_ONLY_DATE_SUFFIX;
    }

    if (!parts) {
      return undefined;
    }

    return formatParsedDate(parts);
  },
  // Returns the denomination in the smallest unit the catalogue uses, so
  // `25 Bani` (25) sorts below `1 Leu` (100) and `1,000 Lei` (100000) sorts
  // Above `100 Lei` (10000). The unit is part of the value, not a label.
  denominationUnitMultiplier = function denominationUnitMultiplier(
    unit: string,
  ): number {
    const trimmedUnit = unit.trim().toLowerCase();

    if (trimmedUnit.startsWith("ban")) {
      return 1;
    }

    if (trimmedUnit.startsWith("leu") || trimmedUnit.startsWith("lei")) {
      return BANI_PER_LEU;
    }

    return 1;
  },
  parseDenominationValue = function parseDenominationValue(
    value: string | undefined,
  ): number | undefined {
    const match = DENOMINATION_PATTERN.exec((value ?? "").trim());

    if (!match) {
      return undefined;
    }

    {
      const amount = Number(match[1].replaceAll(",", ""));

      if (!Number.isFinite(amount)) {
        return undefined;
      }

      return amount * denominationUnitMultiplier(match[2]);
    }
  },
  // Returns the grade's numeric part. The suffix (EPQ, PL, a star) is a
  // Qualifier on the same grade, so a `66 EPQ` and a `66` tie and are broken
  // By the display string rather than by the alphabet.
  parseGradeValue = function parseGradeValue(
    value: string | undefined,
  ): number | undefined {
    const match = GRADE_NUMBER.exec(value ?? "");

    if (!match) {
      return undefined;
    }

    {
      const numeric = Number(match[1]);

      if (Number.isFinite(numeric)) {
        return numeric;
      }
      return undefined;
    }
  },
  // The three bands the catalogue trade uses: uncirculated (65+), choice (50–64),
  // And circulated below that. A readable grade with no match reads as `none`.
  gradeTier = function gradeTier(
    value: string | undefined,
  ): "none" | "unc" | "choice" | "circulated" {
    const numeric = parseGradeValue(value);

    if (numeric == undefined) {
      return "none";
    }

    if (numeric >= UNCIRCULATED_GRADE_MIN) {
      return "unc";
    }

    if (numeric >= CHOICE_GRADE_MIN) {
      return "choice";
    }
    return "circulated";
  },
  scalarColumn = <K extends string>(
    key: K,
    label: string,
    overrides: Readonly<
      Omit<Readonly<Partial<DomainTypes.TableColumn>>, "key">
    > = {},
  ): Readonly<DomainTypes.TableColumn> & { readonly key: K } => {
    const returnValue: Readonly<DomainTypes.TableColumn> & {
      readonly key: K;
    } = {
      align: "left",
      filterable: true,
      hideable: true,
      isTags: false,
      key,
      kind: "data",
      label,
      matchMode: "includes",
      multiple: false,
      normalize: undefined,
      slideshowFilter: true,
      // Optional `(note) => number | undefined`: the ordering value, when the printed
      // Text is not the sort the collector means (see parseNoteDate).
      sortValue: undefined,
      sortable: true,
      sticky: false,
      // For data columns `width` is a preferred share of the viewport rather than a
      // Pixel width: the shares are close to the space each field needs, so the
      // Table stretches evenly instead of one short-code column swallowing the
      // Slack. The whole row still fills the viewport at every width.
      width: undefined,
      ...overrides,
    };
    return returnValue;
  },
  tableColumns = [
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "reorder",
      kind: "reorder",
      label: "",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: false,
      // The drag cell is the row's outer left edge, so it pins with the
      // Identity block: the selection border then stays at that edge instead
      // Of sliding under the pinned columns when the table is panned.
      sticky: true,
      // The drag handle is 12px of dots; 6px of breathing room on each side
      // Keeps the target at the 24px accessibility minimum.
      width: 24,
    },
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "selection",
      kind: "selection",
      label: "",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: false,
      sticky: true,
      width: 44,
    },
    {
      align: "right",
      filterable: false,
      hideable: true,
      isTags: false,
      key: "id",
      kind: "order",
      // Display order, not the note id: the `#` label keeps collectors from
      // Reading this column as a database identifier.
      label: "#",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: true,
      // Display order is part of the row's identity: pin it with the selection
      // And thumbnail cells so panning the data columns can never slide it
      // Under the pinned block.
      sticky: true,
      // Sized for four tabular digits in the body and the active sort chevron
      // In the header, with 4px of horizontal cell padding.
      width: 48,
    },
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "thumbnail",
      kind: "thumbnail",
      label: "Front",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: false,
      sticky: true,
      // The 56px front image and the FRONT header both fit, with 6px of
      // Padding on each side. A note is identified by its picture, so the
      // Image gets the size of a field, not of an icon.
      width: 68,
    },
    scalarColumn("catalog_number", "Catalog #", {
      hideable: false,
      matchMode: "catalogPrefix",
      multiple: true,
      sticky: true,
      width: 116,
    }),
    scalarColumn("denomination", "Denomination", {
      multiple: true,
      normalize: normalizeDenominationFilterValue,
      sortValue: (note) => parseDenominationValue(note.denomination),
      // The row's primary label: it holds a collector's eye, so it carries the
      // Largest share of the leftover viewport.
      width: 200,
    }),
    scalarColumn("issue_date", "Date", {
      multiple: true,
      sortValue: (note) => parseNoteDate(note.issue_date),
      width: 110,
    }),
    scalarColumn("grading_company", "Company", {
      width: 96,
    }),
    scalarColumn("grade", "Grade", {
      multiple: true,
      sortValue: (note) => parseGradeValue(note.grade),
      width: 110,
    }),
    scalarColumn("serial", "Serial", {
      width: 132,
    }),
    scalarColumn("tags", "Tags", {
      isTags: true,
      // A flex weight rather than a fixed width: every data column scales with
      // The viewport, while the control columns keep their exact width. The
      // Chip strip is the second-widest share, so a couple of tags fit before
      // The overflow marker has to stand in for them.
      width: 180,
    }),
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "actions",
      kind: "actions",
      // The header renders no visible label (the three-dot button explains
      // Itself); the string is only the column's accessible name.
      label: "ACTIONS",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      pin: "end",
      slideshowFilter: false,
      sortable: false,
      // The row menu is the row's only way to Open, Edit, Copy, Insert or
      // Delete, so it pins to the card's right edge: panning the data columns
      // Must never take it off screen. `pin` is the end-pinned twin of
      // `sticky`; a column never has both.
      sticky: false,
      // The 30px row menu button plus 4px of compact padding each side, with a
      // Little breathing room so it does not touch the tags column.
      width: 54,
    },
  ] as const satisfies readonly DomainTypes.TableColumn[],
  byKey = new Map<string, DomainTypes.TableColumn>(
    tableColumns.map((column) => [column.key, column]),
  ),
  getTableColumn = function getTableColumn(
    key: string,
  ): DomainTypes.TableColumn | undefined {
    return byKey.get(key) ?? undefined;
  },
  dataColumns = tableColumns.filter((column) => column.kind === "data"),
  // The columns the collector may hide, in table order. Everything else
  // (selection, thumbnail, catalog number, actions, reorder) is permanent.
  hideableColumns = tableColumns.filter((column) => column.hideable),
  hideableColumnKeys = hideableColumns.map((column) => column.key),
  // Hiding is only a choice for field columns; at least one of these must stay
  // Visible so the table is never reduced to identity columns alone.
  hideableDataColumns = hideableColumns.filter(
    (column) => column.kind === "data",
  ),
  // The All-fields chip searches every visible data column, including tag names.
  // Terms are ANDed; each term is ORed across the columns, so `22a PMG` reads as
  // "both words appear somewhere in the row".
  searchColumnKeys = dataColumns.map((column) => column.key),
  // Permanent columns always render; a hideable column renders only while the
  // Collector's per-collection choice includes it.
  columnsVisibleIn = function columnsVisibleIn(
    columns: readonly DomainTypes.TableColumn[],
    visibleColumnKeys: readonly string[],
  ): readonly DomainTypes.TableColumn[] {
    return columns.filter(
      (column) => !column.hideable || visibleColumnKeys.includes(column.key),
    );
  },
  // The All-fields search sees only the columns the collector has not hidden,
  // So a hidden column can never keep hiding rows.
  searchColumnsFor = function searchColumnsFor(
    visibleColumnKeys: readonly string[],
  ): readonly DomainTypes.TableColumn[] {
    return columnsVisibleIn(dataColumns, visibleColumnKeys);
  },
  // Computes the rendered width of every visible column for a table of
  // `tableWidth` px. Control columns keep their declared width exactly; the data
  // Columns share the leftover in proportion to their declared width, so they
  // Flex with the viewport while the identity columns stay put. `reservedWidth`
  // Covers cells outside the model, such as the scrollbar gutter.
  flexibleColumnWidth = function flexibleColumnWidth({
    column,
    columnCount,
    index,
    remaining,
    totalAvailable,
    weightTotal,
  }: {
    readonly column: Readonly<Pick<DomainTypes.TableColumn, "width">>;
    readonly columnCount: number;
    readonly index: number;
    readonly remaining: number;
    readonly totalAvailable: number;
    readonly weightTotal: number;
  }): number {
    if (index === columnCount - 1) {
      return remaining;
    }

    if (weightTotal > 0) {
      return (totalAvailable * (column.width ?? 0)) / weightTotal;
    }

    return totalAvailable / columnCount;
  },
  assignFixedColumnWidths = function assignFixedColumnWidths(
    widths: Readonly<Record<string, number>>,
    columns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "kind" | "width">
    >[],
  ): void {
    for (const column of columns) {
      if (column.kind !== "data") {
        Reflect.set(widths, column.key, column.width ?? 0);
      }
    }
  },
  assignFlexibleColumnWidths = function assignFlexibleColumnWidths(
    widths: Readonly<Record<string, number>>,
    columns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "width">
    >[],
    layout: { readonly available: number; readonly weightTotal: number },
  ): void {
    // Give the last flexible column whatever rounding is left, so the columns
    // Always add up to the table width and the browser has no leftover to
    // Spread across — and thereby stretch — the fixed columns.
    let remaining = layout.available;

    for (const [index, column] of columns.entries()) {
      const width = flexibleColumnWidth({
        column,
        columnCount: columns.length,
        index,
        remaining,
        totalAvailable: layout.available,
        weightTotal: layout.weightTotal,
      });

      Reflect.set(widths, column.key, Math.max(0, width));
      remaining -= width;
    }
  },
  tableColumnWidths = function tableColumnWidths(
    visibleColumns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "kind" | "width">
    >[],
    tableWidth: number,
    reservedWidth = 0,
  ): Record<string, number> {
    const widths: Record<string, number> = {},
      fixedTotal = visibleColumns
        .filter((column) => column.kind !== "data")
        .reduce((sum, column) => sum + (column.width ?? 0), 0),
      available = Math.max(0, tableWidth - reservedWidth - fixedTotal),
      flexibleColumns = visibleColumns.filter(
        (column) => column.kind === "data",
      ),
      weightTotal = flexibleColumns.reduce(
        (sum, column) => sum + (column.width ?? 0),
        0,
      );

    assignFixedColumnWidths(widths, visibleColumns);
    assignFlexibleColumnWidths(widths, flexibleColumns, {
      available,
      weightTotal,
    });

    return widths;
  },
  // Pinned columns stay put while the table pans, so each needs the sum of the
  // Declared widths of the pinned columns that come before it. Only *visible*
  // Pinned columns count: a hidden column must leave no gap in the pinned block.
  // A pinned data column flexes, so the caller may pass the rendered widths
  // Instead of the model's preferred widths.
  findColumn = function findColumn(
    isPredicate: (column: DomainTypes.TableColumn) => boolean,
    missing: string,
  ): DomainTypes.TableColumn {
    const column = tableColumns.find((entry) => isPredicate(entry));

    if (!column) {
      throw new Error(missing);
    }

    return column;
  },
  stickyOffsets = function stickyOffsets(
    visibleColumns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "sticky" | "width">
    >[] = tableColumns,
    widths?: Readonly<Record<string, number>>,
  ): Record<string, number> {
    const offsets: Record<string, number> = {};
    let left = 0;

    for (const column of visibleColumns) {
      if (!column.sticky) {
        continue;
      }

      offsets[column.key] = left;
      left += widths?.[column.key] ?? column.width ?? 0;
    }

    return offsets;
  },
  // The right-most pinned column carries the pan shadow. It is derived from the
  // Visible set rather than document order so a hidden column moves the marker
  // With the block.
  lastStickyKey = function lastStickyKey(
    visibleColumns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "sticky">
    >[] = tableColumns,
  ): string | undefined {
    for (let index = visibleColumns.length - 1; index >= 0; index -= 1) {
      if (visibleColumns[index].sticky) {
        return visibleColumns[index].key;
      }
    }

    return undefined;
  },
  // Pinned-end columns stay put against the card's right edge while the data
  // Columns pan underneath them. Each needs the sum of the declared widths of
  // The end-pinned columns *after* it, so the block stacks from the right.
  stickyRightOffsets = function stickyRightOffsets(
    visibleColumns: readonly (Readonly<
      Pick<DomainTypes.TableColumn, "key" | "width">
    > & { readonly pin?: DomainTypes.TableColumn["pin"] })[] = tableColumns,
    widths?: Readonly<Record<string, number>>,
  ): Record<string, number> {
    const offsets: Record<string, number> = {};
    let right = 0;

    for (let index = visibleColumns.length - 1; index >= 0; index -= 1) {
      const column = visibleColumns[index];

      if (column.pin !== "end") {
        continue;
      }

      offsets[column.key] = right;
      right += widths?.[column.key] ?? column.width ?? 0;
    }

    return offsets;
  },
  // The left-most end-pinned column carries the mirrored pan shadow: it is the
  // Edge the panned data slides under. With one pinned-end column this is that
  // Column; the helper keeps the rule honest if the model ever pins two.
  firstPinnedEndKey = function firstPinnedEndKey(
    visibleColumns: readonly (Readonly<Pick<DomainTypes.TableColumn, "key">> & {
      readonly pin?: DomainTypes.TableColumn["pin"];
    })[] = tableColumns,
  ): string | undefined {
    for (const column of visibleColumns) {
      if (column.pin === "end") {
        return column.key;
      }
    }

    return undefined;
  },
  displayOrderColumn = findColumn(
    (column) => column.kind === "order",
    "The Table model has no display-order column.",
  ),
  // Display order is the table's default sort and still sorts under the `id`
  // Key, exactly as it did before the column model.
  defaultSortKey = displayOrderColumn.key,
  tagsColumn = findColumn(
    (column) => column.isTags,
    "The Table model has no tags column.",
  ),
  tagsColumnKey = tagsColumn.key,
  filterColumns = tableColumns.filter((column) => column.filterable),
  filterColumnKeys = filterColumns.map((column) => column.key),
  slideshowFilterColumns = tableColumns.filter(
    (column) => column.slideshowFilter,
  ),
  slideshowFilterKeys = slideshowFilterColumns.map((column) => column.key),
  sortableColumns = tableColumns.filter((column) => column.sortable),
  sortableColumnKeys = sortableColumns.map((column) => column.key),
  validSortKeys: ReadonlySet<string> = new Set(sortableColumnKeys),
  /**
  Column keys are dynamic (they come from the table model), so read the wire
  shape through one string-keyed view instead of repeating the cast.
  */
  noteField = function noteField(note: DomainTypes.Note, key: string): unknown {
    for (const [field, value] of Object.entries(note)) {
      if (field === key) {
        return value;
      }
    }

    return undefined;
  },
  columnSearchValue = function columnSearchValue(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
  ): string {
    if (column.isTags) {
      return note.tags.map((tag) => tag.name.trim()).join(" ");
    }

    return textValue(noteField(note, column.key) ?? "");
  },
  doesColumnSearchMatches = function doesColumnSearchMatches(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
    term: string | undefined,
  ): boolean {
    const needle = (term ?? "").trim().toLowerCase();

    if (!needle) {
      return false;
    }

    {
      const value = columnSearchValue(note, column);

      // Denominations are stored with thousands separators, so the query goes
      // Through the same normaliser as the column filter: `1000` finds `$1,000`.
      if (column.normalize) {
        return column
          .normalize(value)
          .toLowerCase()
          .includes(column.normalize(needle).toLowerCase());
      }

      return value.toLowerCase().includes(needle);
    }
  },
  doesMatchSearchQuery = function doesMatchSearchQuery(
    note: DomainTypes.Note,
    query?: string,
    columns: readonly DomainTypes.TableColumn[] = dataColumns,
  ): boolean {
    const terms = (query ?? "")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (terms.length === 0) {
      return true;
    }

    return terms.every((term) =>
      columns.some((column) => doesColumnSearchMatches(note, column, term)),
    );
  },
  tableColumnsModule = {
    columnSearchMatches: doesColumnSearchMatches,
    columnsVisibleIn,
    dataColumns,
    defaultSortKey,
    filterColumnKeys,
    firstPinnedEndKey,
    getTableColumn,
    gradeTier,
    hideableColumnKeys,
    hideableColumns,
    hideableDataColumns,
    lastStickyKey,
    matchesSearchQuery: doesMatchSearchQuery,
    normalizeDenominationFilterValue,
    noteField,
    parseDenominationValue,
    parseGradeValue,
    parseNoteDate,
    searchColumnKeys,
    searchColumnsFor,
    slideshowFilterKeys,
    sortableColumnKeys,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
    tableColumns,
    tagsColumnKey,
    validSortKeys,
  };

export default tableColumnsModule;
