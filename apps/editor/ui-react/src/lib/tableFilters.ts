import type { FilterCondition, FilterField } from "../types/domain";
import { textValue } from "./text";

// The filter bar's chip model, shared by the Table screen and the filter bar
// Component. A condition is one chip: a field, a value, and an optional
// Negation. The bar only ever hands the table committed conditions.
const defaultFilterField: FilterField = "catalog_number",
  filterFieldLabels: Record<FilterField, string> = {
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
  rangeEndpoint = /^([^\d]*)(\d+)$/,
  // A range may not quietly become hundreds of chips: above this the commit is
  // Refused, so the parser reports it instead of expanding.
  maxRangeValues = 100,
  filterFieldLabel = function filterFieldLabel(field: FilterField): string {
    return filterFieldLabels[field];
  },
  filterPlaceholderFor = function filterPlaceholderFor(
    field: FilterField,
  ): string {
    if (field === "all") {
      return "Search every visible field…";
    }
    return `Filter ${filterFieldLabel(field).toLowerCase()}…`;
  },
  makeCondition = function makeCondition(
    field: FilterField,
    value: string,
    negated = false,
  ): FilterCondition {
    conditionSeq += 1;
    return { field, id: `filter-${conditionSeq}`, negated, value };
  },
  conditionIdentity = function conditionIdentity(
    condition: FilterCondition,
  ): string {
    let text;
    if (condition.negated) {
      text = "!";
    } else {
      text = "";
    }
    return `${condition.field}:${text}${condition.value.toLowerCase()}`;
  },
  // Returns the values a token expands to, or undefined when its range is too wide.
  expandRangeValue = function expandRangeValue(
    value: string,
  ): string[] | undefined {
    const endpoints = value.split("-");

    if (endpoints.length !== 2) {
      return [value];
    }

    {
      const left = rangeEndpoint.exec(endpoints[0].trim()),
        right = rangeEndpoint.exec(endpoints[1].trim());

      if (!left || !right || (right[1] || left[1]) !== left[1]) {
        return [value];
      }

      {
        const low = Math.min(Number(left[2]), Number(right[2])),
          high = Math.max(Number(left[2]), Number(right[2])),
          count = high - low + 1;

        if (count > maxRangeValues) {
          return undefined;
        }

        // One zero-padded side pads both, to the wider digit count.
        {
          let width;
          if (left[2].startsWith("0") || right[2].startsWith("0")) {
            width = Math.max(left[2].length, right[2].length);
          } else {
            width = 0;
          }

          return Array.from(
            { length: count },
            (_, index) =>
              `${left[1]}${String(low + index).padStart(width, "0")}`,
          );
        }
      }
    }
  },
  // Chips already present win: identity is per chip and case-insensitive, so
  // `M1-M3, M2` adds no second M2.
  appendConditions = function appendConditions(
    conditions: readonly FilterCondition[],
    incoming: readonly FilterCondition[],
  ): FilterCondition[] {
    const seen = new Set(conditions.map(conditionIdentity)),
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
    conditions: readonly FilterCondition[],
    incoming: readonly FilterCondition[],
    mode: string,
  ): FilterCondition[] {
    if (mode === "add") {
      return appendConditions(conditions, incoming);
    }

    return appendConditions([], incoming);
  },
  // One committed input may carry several values (`22, 19`), a range (`M1-M8`)
  // And a negation (`!PMG`); each value becomes its own chip so the row states
  // Exactly what it means. A range wider than the cap refuses the whole commit,
  // So the typed draft can stay in the field. A caller that cannot refuse (a
  // Slideshow link) asks for `expandRanges: false` and gets the text verbatim.
  parseFilterInput = function parseFilterInput(
    field: FilterField,
    raw: unknown,
    { expandRanges = true }: { expandRanges?: boolean } = {},
  ): { conditions: FilterCondition[]; tooWide: boolean } {
    const parsed: FilterCondition[] = [];

    for (const token of textValue(raw ?? "").split(",")) {
      const trimmed = token.trim();
      if (!trimmed) {
        continue;
      }

      {
        const negated = trimmed.startsWith("!");
        let value, value2;

        if (negated) {
          value2 = trimmed.slice(1);
        } else {
          value2 = trimmed;
        }
        value = value2.trim();

        if (!value) {
          continue;
        }

        {
          let values;
          if (expandRanges) {
            values = expandRangeValue(value);
          } else {
            values = [value];
          }

          if (values == undefined) {
            return { conditions: [], tooWide: true };
          }

          for (const item of values) {
            parsed.push(makeCondition(field, item, negated));
          }
        }
      }
    }

    return { conditions: appendConditions([], parsed), tooWide: false };
  },
  // Chips grouped by field: same-field values OR, different fields AND.
  groupConditions = function groupConditions(
    conditions: readonly FilterCondition[],
  ): { field: FilterField; items: FilterCondition[] }[] {
    const groups = new Map<FilterField, FilterCondition[]>();

    for (const condition of conditions) {
      if (!groups.has(condition.field)) {
        groups.set(condition.field, []);
      }
      groups.get(condition.field)?.push(condition);
    }

    return Array.from(groups, ([field, items]) => ({ field, items }));
  };
export { defaultFilterField, maxRangeValues };

let conditionSeq = 0;

export {
  appendConditions,
  commitConditions,
  conditionIdentity,
  filterFieldLabel,
  filterPlaceholderFor,
  groupConditions,
  makeCondition,
  parseFilterInput,
};
