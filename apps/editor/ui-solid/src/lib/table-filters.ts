import type DomainTypes from "../types/domain";
import textValue from "./text";

interface FieldGroup {
  readonly field: DomainTypes.FilterField;
  readonly items: readonly DomainTypes.FilterCondition[];
}

interface RangeEndpoint {
  readonly digits: string;
  readonly prefix: string;
}

interface ParsedRange {
  readonly left: RangeEndpoint;
  readonly right: RangeEndpoint;
}

const fieldLabels: Record<DomainTypes.FilterField, string> = {
    all: "All fields",
    catalog_number: "Catalog",
    collection_name: "Collection",
    denomination: "Denomination",
    grade: "Grade",
    grading_company: "Company",
    issue_date: "Date",
    serial: "Serial",
    tags: "Tags",
  },
  labels = fieldLabels,
  counter = { value: 0 },
  defaultFilterField: DomainTypes.FilterField = "catalog_number",
  maxRangeValues = 100,
  rangeShape = /^(?<prefix>\D*)(?<digits>\d+)$/u,
  labelFor = function labelFor(field: DomainTypes.FilterField): string {
    return labels[field];
  },
  placeholderFor = function placeholderFor(
    field: DomainTypes.FilterField,
  ): string {
    if (field === "all") {
      return "Search every visible field…";
    }
    return `Filter ${labelFor(field).toLowerCase()}…`;
  },
  makeCondition = function makeCondition(
    field: DomainTypes.FilterField,
    value: string,
    isNegated = false,
  ): DomainTypes.FilterCondition {
    counter.value += 1;
    return {
      field,
      id: `filter-${String(counter.value)}`,
      negated: isNegated,
      value,
    };
  },
  identityOf = function identityOf(
    condition: DomainTypes.FilterCondition,
  ): string {
    let mark = "";
    if (condition.negated) {
      mark = "!";
    }
    return `${condition.field}:${mark}${condition.value.toLowerCase()}`;
  },
  toRangeEndpoint = function toRangeEndpoint(
    raw: string,
  ): RangeEndpoint | undefined {
    const match = rangeShape.exec(raw.trim()),
      prefix = match?.groups?.prefix,
      digits = match?.groups?.digits;
    if (prefix === undefined || digits === undefined) {
      return undefined;
    }
    return { digits, prefix };
  },
  parseRangeEndpoints = function parseRangeEndpoints(
    pieces: readonly string[],
  ): ParsedRange | undefined {
    const left = toRangeEndpoint(pieces[0]),
      right = toRangeEndpoint(pieces[1]);
    if (left === undefined || right === undefined) {
      return undefined;
    }
    if (right.prefix !== "" && right.prefix !== left.prefix) {
      return undefined;
    }
    return { left, right: { digits: right.digits, prefix: left.prefix } };
  },
  parseRange = function parseRange(value: string): ParsedRange | undefined {
    const pieces = value.split("-");
    if (pieces.length !== 2) {
      return undefined;
    }
    return parseRangeEndpoints(pieces);
  },
  rangeWidth = function rangeWidth(
    leftDigits: string,
    rightDigits: string,
  ): number {
    if (leftDigits.startsWith("0") || rightDigits.startsWith("0")) {
      return Math.max(leftDigits.length, rightDigits.length);
    }
    return 0;
  },
  rangeValuesFor = function rangeValuesFor(
    range: ParsedRange,
    low: number,
    count: number,
  ): readonly string[] {
    const width = rangeWidth(range.left.digits, range.right.digits);
    return Array.from(
      { length: count },
      (_, index) =>
        `${range.left.prefix}${String(low + index).padStart(width, "0")}`,
    );
  },
  expandParsedRange = function expandParsedRange(
    range: ParsedRange,
  ): readonly string[] | undefined {
    const low = Math.min(Number(range.left.digits), Number(range.right.digits)),
      high = Math.max(Number(range.left.digits), Number(range.right.digits)),
      count = high - low + 1;
    if (count > maxRangeValues) {
      return undefined;
    }
    return rangeValuesFor(range, low, count);
  },
  expandRange = function expandRange(
    raw: string,
  ): readonly string[] | undefined {
    const range = parseRange(raw);
    if (range === undefined) {
      return [raw];
    }
    return expandParsedRange(range);
  },
  appendConditions = function appendConditions(
    existing: readonly DomainTypes.FilterCondition[],
    incoming: readonly DomainTypes.FilterCondition[],
  ): readonly DomainTypes.FilterCondition[] {
    const seen = new Set(existing.map((condition) => identityOf(condition))),
      added = incoming.filter((condition) => {
        const key = identityOf(condition);
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
    return [...existing, ...added];
  },
  commitConditions = function commitConditions(
    existing: readonly DomainTypes.FilterCondition[],
    incoming: readonly DomainTypes.FilterCondition[],
    mode: string,
  ): readonly DomainTypes.FilterCondition[] {
    if (mode === "add") {
      return appendConditions(existing, incoming);
    }
    return appendConditions([], incoming);
  },
  parseNegatedToken = function parseNegatedToken(token: string): {
    readonly isNegated: boolean;
    readonly value: string;
  } {
    const trimmed = token.trim(),
      isNegated = trimmed.startsWith("!");
    if (isNegated) {
      return { isNegated, value: trimmed.slice(1).trim() };
    }
    return { isNegated, value: trimmed };
  },
  parseToken = function parseToken(
    field: DomainTypes.FilterField,
    token: string,
    isExpandRanges: boolean,
  ): readonly DomainTypes.FilterCondition[] | undefined {
    const parsed = parseNegatedToken(token);
    if (parsed.value === "") {
      return [];
    }
    let values: readonly string[] | undefined = [parsed.value];
    if (isExpandRanges) {
      values = expandRange(parsed.value);
    }
    if (values === undefined) {
      return undefined;
    }
    return values.map((entry) => makeCondition(field, entry, parsed.isNegated));
  },
  parseFilterInput = function parseFilterInput(
    field: DomainTypes.FilterField,
    raw: unknown,
    { expandRanges = true }: { readonly expandRanges?: boolean } = {},
  ): { conditions: readonly DomainTypes.FilterCondition[]; tooWide: boolean } {
    const parts = textValue(raw ?? "").split(","),
      collected: DomainTypes.FilterCondition[] = [];
    for (const part of parts) {
      const parsed = parseToken(field, part, expandRanges);
      if (parsed === undefined) {
        return { conditions: [], tooWide: true };
      }
      collected.push(...parsed);
    }
    return { conditions: appendConditions([], collected), tooWide: false };
  },
  groupConditions = function groupConditions(
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly FieldGroup[] {
    const grouped = new Map<
        DomainTypes.FilterField,
        DomainTypes.FilterCondition[]
      >(),
      groups: FieldGroup[] = [];
    for (const condition of conditions) {
      const { field } = condition,
        bucket = grouped.get(field) ?? [];
      bucket.push(condition);
      grouped.set(field, bucket);
    }
    for (const [field, items] of grouped) {
      groups.push({ field, items });
    }
    return groups;
  },
  tableFiltersModule = {
    appendConditions,
    commitConditions,
    conditionIdentity: identityOf,
    defaultFilterField,
    filterFieldLabel: labelFor,
    filterPlaceholderFor: placeholderFor,
    groupConditions,
    makeCondition,
    maxRangeValues,
    parseFilterInput,
  };

export default tableFiltersModule;
