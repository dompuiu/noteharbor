// Sort and filter value readers for the Table screen's column model.
//
// Filters and search read the printed text, but ordering must not: `1917`
// And `01/01/1917` are the same year yet compare as unrelated strings, and
// `1,000 Lei` sorts before `100 Lei`. A column that reads as a number or a
// Date declares `sortValue`, and the table orders on that instead of on the
// Rendered string. Null means "cannot be read" and always sorts last, so a
// Missing field never floats to the top of a view labelled "sorted by date".

interface ParsedDateParts {
  readonly day: string;
  readonly month: string;
  readonly year: string;
}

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
  normalizedDenominationFromMatch = function normalizedDenominationFromMatch(
    trimmed: string,
    match: readonly string[],
  ): string {
    const [, rawIntegerPart, decimalPart = "", suffix = ""] = match,
      integerDigits = rawIntegerPart.replaceAll(",", "");
    if (!/^\d+$/.test(integerDigits)) {
      return trimmed;
    }
    return `${addThousandsSeparators(integerDigits)}${decimalPart}${suffix}`;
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
    return normalizedDenominationFromMatch(trimmed, match);
  },
  // Returns a YYYYMMDD-shaped number. The stored dates are month-first
  // (`12/21/1938`, `05/13/1893`), so the first group is the month. A year-only
  // Value is a year, not a missing date: it sorts as the first day of that
  // Year instead of being pushed to the end of the list.
  extractDateParts = function extractDateParts(
    raw: string,
  ): ParsedDateParts | undefined {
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
  formatParsedDate = function formatParsedDate(
    parts: ParsedDateParts,
  ): number | undefined {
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

    if (numeric === undefined) {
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
  tableColumnValuesModule = {
    gradeTier,
    normalizeDenominationFilterValue,
    parseDenominationValue,
    parseGradeValue,
    parseNoteDate,
  };

export default tableColumnValuesModule;
