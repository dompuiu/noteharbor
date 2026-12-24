import type DomainTypes from "../types/domain";
import textValue from "./text";

interface FilterConditionGroup {
  readonly field: DomainTypes.FilterField;
  readonly items: readonly DomainTypes.FilterCondition[];
}

interface ParsedRange {
  readonly left: readonly string[];
  readonly right: readonly string[];
}

// The filter bar's chip model, shared by the Table screen and the filter bar
// Component. A condition is one chip: a field, a value, and an optional
// Negation. The bar only ever hands the table committed conditions.
const defaultFilterField: DomainTypes.FilterField = "catalog_number",
  filterFieldLabels: Record<DomainTypes.FilterField, string> = {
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
  // A range is two endpoints with the same non-digit prefix (`22-25`, `M1-M8`).
  // The right side may inherit the left's prefix (`M1-8`), a descending pair
  // Swaps (`25-22`), and zero padding is kept (`M01-M03`). Anything else is one
  // Literal value, exactly as before this existed.
  rangeEndpoint = /^(?<prefix>[^\d]*)(?<digits>\d+)$/,
  // A range may not quietly become hundreds of chips: above this the commit is
  // Refused, so the parser reports it instead of expanding.
  maxRangeValues = 100,
  conditionState = { seq: 0 },
  filterFieldLabel = function filterFieldLabel(
    field: DomainTypes.FilterField,
  ): string {
    return filterFieldLabels[field];
  },
  filterPlaceholderFor = function filterPlaceholderFor(
    field: DomainTypes.FilterField,
  ): string {
    if (field === "all") {
      return "Search every visible field…";
    }
    return `Filter ${filterFieldLabel(field).toLowerCase()}…`;
  },
  makeCondition = function makeCondition(
    field: DomainTypes.FilterField,
    value: string,
    isNegated = false,
  ): DomainTypes.FilterCondition {
    const state = conditionState;
    state.seq += 1;
    return { field, id: `filter-${state.seq}`, negated: isNegated, value };
  },
  conditionIdentity = function conditionIdentity(
    condition: DomainTypes.FilterCondition,
  ): string {
    let text = "";
    if (condition.negated) {
      text = "!";
    }
    return `${condition.field}:${text}${condition.value.toLowerCase()}`;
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
  parseRange = function parseRange(
    value: string,
  ): { left: RegExpExecArray; right: RegExpExecArray } | undefined {
    const endpoints = value.split("-");
    if (endpoints.length !== 2) {
      return undefined;
    }
    {
      const left = rangeEndpoint.exec(endpoints[0].trim()),
        right = rangeEndpoint.exec(endpoints[1].trim());
      if (!left || !right || (right[1] || left[1]) !== left[1]) {
        return undefined;
      }
      return { left, right };
    }
  },
  // Returns the values a token expands to, or undefined when its range is too wide.
  rangeValuesFor = function rangeValuesFor(
    range: ParsedRange,
    low: number,
    count: number,
  ): readonly string[] {
    // One zero-padded side pads both, to the wider digit count.
    const width = rangeWidth(range.left[2], range.right[2]);

    return Array.from(
      { length: count },
      (_, index) =>
        `${range.left[1]}${String(low + index).padStart(width, "0")}`,
    );
  },
  expandParsedRange = function expandParsedRange(
    range: ParsedRange,
  ): readonly string[] | undefined {
    const low = Math.min(Number(range.left[2]), Number(range.right[2])),
      high = Math.max(Number(range.left[2]), Number(range.right[2])),
      count = high - low + 1;

    if (count > maxRangeValues) {
      return undefined;
    }
    return rangeValuesFor(range, low, count);
  },
  expandRangeValue = function expandRangeValue(
    value: string,
  ): readonly string[] | undefined {
    const range = parseRange(value);
    if (!range) {
      return [value];
    }
    return expandParsedRange(range);
  },
  // Chips already present win: identity is per chip and case-insensitive, so
  // `M1-M3, M2` adds no second M2.
  appendConditions = function appendConditions(
    conditions: readonly DomainTypes.FilterCondition[],
    incoming: readonly DomainTypes.FilterCondition[],
  ): readonly DomainTypes.FilterCondition[] {
    const seen = new Set(
        conditions.map((condition) => conditionIdentity(condition)),
      ),
      added = incoming.filter((condition) => {
        const identity = conditionIdentity(condition);

        if (seen.has(identity)) {
          return false;
        }

        seen.add(identity);
        return true;
      });

    return [...conditions, ...added];
  },
  // Commit is the one path for typed values and tag picks. Replace (the default)
  // Clears every committed chip and commits only the incoming values, so a new
  // Search never stacks on the old one. Add widens the same-field OR and keeps
  // Every other field.
  commitConditions = function commitConditions(
    conditions: readonly DomainTypes.FilterCondition[],
    incoming: readonly DomainTypes.FilterCondition[],
    mode: string,
  ): readonly DomainTypes.FilterCondition[] {
    if (mode === "add") {
      return appendConditions(conditions, incoming);
    }

    return appendConditions([], incoming);
  },
  parseNegatedToken = function parseNegatedToken(token: string): {
    negated: boolean;
    value: string;
  } {
    const trimmed = token.trim(),
      isNegated = trimmed.startsWith("!");
    let value = trimmed;
    if (isNegated) {
      value = trimmed.slice(1);
    }
    return { negated: isNegated, value: value.trim() };
  },
  tokenConditions = function tokenConditions(
    field: DomainTypes.FilterField,
    token: string,
    isExpandRanges: boolean,
  ): readonly DomainTypes.FilterCondition[] | undefined {
    const parsed = parseNegatedToken(token);
    if (!parsed.value) {
      return [];
    }

    let values: readonly string[] | undefined = [parsed.value];
    if (isExpandRanges) {
      values = expandRangeValue(parsed.value);
    }
    if (values === undefined) {
      return undefined;
    }
    return values.map((item) => makeCondition(field, item, parsed.negated));
  },
  // One committed input may carry several values (`22, 19`), a range (`M1-M8`)
  // And a negation (`!PMG`); each value becomes its own chip so the row states
  // Exactly what it means. A range wider than the cap refuses the whole commit,
  // So the typed draft can stay in the field. A caller that cannot refuse (a
  // Slideshow link) asks for `expandRanges: false` and gets the text verbatim.
  parseFilterInput = function parseFilterInput(
    field: DomainTypes.FilterField,
    raw: unknown,
    { expandRanges = true }: { readonly expandRanges?: boolean } = {},
  ): { conditions: readonly DomainTypes.FilterCondition[]; tooWide: boolean } {
    const parsed: DomainTypes.FilterCondition[] = [],
      tokens = textValue(raw ?? "").split(",");

    for (const token of tokens) {
      const conditions = tokenConditions(field, token, expandRanges);

      if (conditions === undefined) {
        return { conditions: [], tooWide: true };
      }

      parsed.push(...conditions);
    }

    return { conditions: appendConditions([], parsed), tooWide: false };
  },
  // Chips grouped by field: same-field values OR, different fields AND.
  groupConditions = function groupConditions(
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly FilterConditionGroup[] {
    const groups = new Map<
        DomainTypes.FilterField,
        DomainTypes.FilterCondition[]
      >(),
      groupList: FilterConditionGroup[] = [];
    for (const condition of conditions) {
      if (!groups.has(condition.field)) {
        groups.set(condition.field, []);
      }
      groups.get(condition.field)?.push(condition);
    }
    for (const [field, items] of groups) {
      groupList.push({ field, items });
    }
    return groupList;
  },
  tableFiltersModule = {
    appendConditions,
    commitConditions,
    conditionIdentity,
    defaultFilterField,
    filterFieldLabel,
    filterPlaceholderFor,
    groupConditions,
    makeCondition,
    maxRangeValues,
    parseFilterInput,
  };

export default tableFiltersModule;
