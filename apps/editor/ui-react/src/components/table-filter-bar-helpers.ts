import type DomainTypes from "../types/domain";
import tableColumnsModule from "../lib/table-columns";
import tableFiltersModule from "../lib/table-filters";

const { tagsColumnKey } = tableColumnsModule,
  { defaultFilterField } = tableFiltersModule,
  // Column keys are arbitrary strings; the filter helpers index a field-label
  // Map, so a key is read as a filter field exactly as it was before strictness.
  negatedPrefix = function negatedPrefix(isNegated: boolean): string {
    if (isNegated) {
      return "!";
    }
    return "";
  },
  negatedChipLabel = function negatedChipLabel(isNegated: boolean): string {
    if (isNegated) {
      return "not ";
    }
    return "";
  },
  negatedChipClassName = function negatedChipClassName(
    isNegated: boolean,
  ): string {
    if (isNegated) {
      return " table-filter-chip--negated";
    }
    return "";
  },
  parseEditedConditionDraft = function parseEditedConditionDraft(raw: string): {
    negated: boolean;
    value: string;
  } {
    if (raw.startsWith("!")) {
      return { negated: true, value: raw.slice(1).trim() };
    }
    return { negated: false, value: raw.trim() };
  },
  popoverExtraClassName = function popoverExtraClassName(name: string): string {
    if (name) {
      return ` ${name}`;
    }
    return "";
  },
  moreFilterCountSuffix = function moreFilterCountSuffix(
    count: number,
  ): string {
    if (count === 1) {
      return "";
    }
    return "s";
  },
  moreFilterOpenClassName = function moreFilterOpenClassName(
    isOpen: boolean,
  ): string {
    if (isOpen) {
      return " table-filter-more--open";
    }
    return "";
  },
  resolveAriaAutocomplete = function resolveAriaAutocomplete(
    filterField: DomainTypes.FilterField,
  ): "list" | undefined {
    if (filterField === tagsColumnKey) {
      return "list";
    }
    return undefined;
  },
  resolveInputBlur = function resolveInputBlur(
    filterField: DomainTypes.FilterField,
    closeTagSuggestions: () => void,
  ): (() => void) | undefined {
    if (filterField === tagsColumnKey) {
      return () => {
        closeTagSuggestions();
      };
    }
    return undefined;
  },
  filterFieldNames: Readonly<Set<string>> = new Set([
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
    return filterFieldNames.has(value);
  },
  asFilterField = function asFilterField(
    value: string,
  ): DomainTypes.FilterField {
    if (isFilterField(value)) {
      return value;
    }
    return defaultFilterField;
  },
  tableFilterBarHelpersModule = {
    asFilterField,
    moreFilterCountSuffix,
    moreFilterOpenClassName,
    negatedChipClassName,
    negatedChipLabel,
    negatedPrefix,
    parseEditedConditionDraft,
    popoverExtraClassName,
    resolveAriaAutocomplete,
    resolveInputBlur,
  };

export default tableFilterBarHelpersModule;
