import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import tableFiltersModule from "./table-filters";
import textValue from "./text";

interface ParsedFilterValue {
  readonly negated: boolean;
  readonly value: string;
}

// URL condition serialization and tag-chip helpers for the note views.
const { tagsColumnKey } = tableColumnsModule,
  { makeCondition } = tableFiltersModule,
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
  // Clicking a tag in either table applies it as a Tags chip. A plain click adds
  // To the current Tags chips; Shift replaces them.
  removeTagConditions = function removeTagConditions(
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly DomainTypes.FilterCondition[] {
    return conditions.filter((condition) => condition.field !== tagsColumnKey);
  },
  doesMatchTagCondition = function doesMatchTagCondition(
    condition: DomainTypes.FilterCondition,
    tagName: string,
  ): boolean {
    return (
      condition.field === tagsColumnKey &&
      !condition.negated &&
      condition.value.toLowerCase() === tagName.toLowerCase()
    );
  },
  hasTagCondition = function hasTagCondition(
    conditions: readonly DomainTypes.FilterCondition[],
    tagName: string,
  ): boolean {
    return conditions.some((condition) =>
      doesMatchTagCondition(condition, tagName),
    );
  },
  addTagCondition = function addTagCondition(
    conditions: readonly DomainTypes.FilterCondition[],
    tagName: string,
    { replace = false }: { readonly replace?: boolean } = {},
  ): readonly DomainTypes.FilterCondition[] {
    let others = conditions;
    if (replace) {
      others = removeTagConditions(conditions);
    }

    if (hasTagCondition(others, tagName)) {
      return others;
    }
    if (!isFilterField(tagsColumnKey)) {
      throw new Error("The tags column key is not a filter field.");
    }

    return [...others, makeCondition(tagsColumnKey, tagName)];
  },
  noteViewConditionsModule = {
    addTagCondition,
    parseConditionsParameter,
    serializeConditions,
  };

export default noteViewConditionsModule;
