import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import textValue from "./text";

// Shared value parsing and formatting helpers for the note view modules.
interface ParsedFilterValue {
  readonly negated: boolean;
  readonly value: string;
}

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

const { getTableColumn, noteField } = tableColumnsModule,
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
  parseFilterBase = function parseFilterBase(normalized: string): {
    readonly negated: boolean;
    readonly rawValue: string;
  } {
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
  resolveFilterValue = function resolveFilterValue(
    normalized: string,
    normalizeValue: ((value: string) => string) | undefined,
  ): ParsedFilterValue {
    const { negated, rawValue: baseValue } = parseFilterBase(normalized),
      value = normalizeFilterValue(baseValue, normalizeValue);

    if (value) {
      return { negated, value };
    }
    return { negated: false, value: "" };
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

    return resolveFilterValue(normalized, normalizeValue);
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
  noteViewValuesModule = {
    parseFilterValue,
    parseScalarFilters,
    valueToString,
  };

export default noteViewValuesModule;
