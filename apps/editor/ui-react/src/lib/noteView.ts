import type {
  FilterCondition,
  FilterField,
  MatchMode,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";
import {
  columnSearchMatches,
  dataColumns,
  defaultSortKey,
  getTableColumn,
  matchesSearchQuery,
  tagsColumnKey,
  validSortKeys,
  noteField,
} from "./tableColumns";
import { makeCondition } from "./tableFilters";
import { matchesCatalogFamily } from "./catalogFamily";
import { textValue } from "./text";

// Filtering, sorting, and URL-condition helpers shared by the Table screen,
// The All notes screen, and the Showcase note picker. The logic used to live
// In NotesTable.jsx; it moved here unchanged so every screen reads one
// Definition of filter and sort semantics.

type ColumnLookup = (key: string) => TableColumn | null;

// One shared collator: same result as String.localeCompare with these
// Options, without rebuilding the collator on every comparison.
let rowSortCollator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  }),
  valueToString = function valueToString(
    note: Note,
    key: string,
    getColumn: ColumnLookup = getTableColumn,
  ): string {
    if (getColumn(key)?.isTags) {
      return note.tags.map((tag) => tag.name).join(", ");
    }

    return textValue(noteField(note, key) ?? "");
  },
  parseFilterValue = function parseFilterValue(
    rawValue: unknown,
    normalizeValue: ((value: string) => string) | null | undefined,
  ): { negated: boolean; value: string } {
    const normalized = textValue(rawValue ?? "")
      .trim()
      .toLowerCase();
    if (!normalized) {
      return { negated: false, value: "" };
    }

    {
      const negated = normalized.startsWith("!");
      let rawParsedValue, value;
      if (negated) {
        rawParsedValue = normalized.slice(1).trim();
      } else {
        rawParsedValue = normalized;
      }

      if (normalizeValue) {
        value = normalizeValue(rawParsedValue);
      } else {
        value = rawParsedValue;
      }

      if (value) {
        return { negated, value };
      }
      return { negated: false, value: "" };
    }
  },
  parseScalarFilters = function parseScalarFilters(
    rawFilterValue: unknown,
    normalizeValue?: ((value: string) => string) | null,
  ): { negated: boolean; value: string }[] {
    return textValue(rawFilterValue ?? "")
      .split(",")
      .map((value) => parseFilterValue(value, normalizeValue))
      .filter(({ value }) => value);
  },
  // The table's catalog filter is a prefix filter, not the catalog-family rule:
  // It accepts any non-digit suffix (`22-3` matches `22`), which keeps separator
  // Notations searchable. A letters-only filter still has to reach letter-prefixed
  // Numbers (`M` matches `M1`), so it skips the digit guard entirely.
  matchesCatalogFilterValue = function matchesCatalogFilterValue(
    noteValue: string,
    filterValue: string,
  ): boolean {
    if (!noteValue.startsWith(filterValue)) {
      return false;
    }

    if (/^[a-z]+$/.test(filterValue)) {
      return true;
    }

    const nextCharacter = noteValue.charAt(filterValue.length);
    return !nextCharacter || !/\d/.test(nextCharacter);
  },
  matchesSingleFilterValue = function matchesSingleFilterValue(
    noteValue: string,
    filterValue: string,
    matchMode: MatchMode = "includes",
  ): boolean {
    if (matchMode === "catalogPrefix") {
      return matchesCatalogFilterValue(noteValue, filterValue);
    }
    if (matchMode === "catalogFamily") {
      return matchesCatalogFamily(noteValue, filterValue);
    }
    if (matchMode === "startsWith") {
      return noteValue.startsWith(filterValue);
    }
    return noteValue.includes(filterValue);
  },
  // A screen may own a column set the shared table model does not know (the
  // Showcase note picker adds its cross-collection scope). A caller that passes
  // `columns` resolves through them; everyone else keeps the table model.
  makeColumnLookup = function makeColumnLookup(
    columns: readonly TableColumn[] | null | undefined,
  ): ColumnLookup {
    if (!columns) {
      return getTableColumn;
    }

    const byKey = new Map<string, TableColumn>(
      columns.map((column): [string, TableColumn] => [column.key, column]),
    );

    // eslint-disable-next-line react/function-component-definition -- lookup helper, not a component
    return (key) => byKey.get(key) ?? null;
  },
  matchesFilterValue = function matchesFilterValue(
    noteValue: string,
    rawFilterValue: unknown,
    matchMode: MatchMode = "includes",
    options: {
      multiple?: boolean;
      normalizeFilterValue?: ((value: string) => string) | null;
    } = {},
  ): boolean {
    const normalizedNoteValue = String(noteValue).toLowerCase();
    let filters;
    if (options.multiple) {
      filters = parseScalarFilters(
        rawFilterValue,
        options.normalizeFilterValue,
      );
    } else {
      filters = [
        parseFilterValue(rawFilterValue, options.normalizeFilterValue),
      ].filter(({ value }) => value);
    }

    if (filters.length === 0) {
      return true;
    }

    {
      const positiveFilters = filters.filter(({ negated }) => !negated),
        negativeFilters = filters.filter(({ negated }) => negated);

      if (positiveFilters.length > 0) {
        const hasPositiveMatch = positiveFilters.some(({ value }) =>
          matchesSingleFilterValue(normalizedNoteValue, value, matchMode),
        );
        if (!hasPositiveMatch) {
          return false;
        }
      }

      return negativeFilters.every(
        ({ value }) =>
          !matchesSingleFilterValue(normalizedNoteValue, value, matchMode),
      );
    }
  },
  matchesTagFilter = function matchesTagFilter(
    note: Note,
    rawFilterValue: unknown,
  ): boolean {
    const filters = parseScalarFilters(rawFilterValue);

    if (filters.length === 0) {
      return true;
    }

    {
      const noteTagNames = note.tags.map((tag) =>
        String(tag.name).trim().toLowerCase(),
      );
      return filters.every(({ negated, value }) => {
        const hasMatch = noteTagNames.some((tagName) =>
          tagName.startsWith(value),
        );
        if (negated) {
          return !hasMatch;
        }
        return hasMatch;
      });
    }
  },
  // Filter chips: one field, one value, optionally negated. Values inside a
  // Field are ORed; different fields are ANDed; a negation must not match.
  groupConditions = function groupConditions(
    conditions: readonly FilterCondition[] | null | undefined,
  ): Map<FilterField, FilterCondition[]> {
    const groups = new Map<FilterField, FilterCondition[]>();

    for (const condition of conditions ?? []) {
      if (!groups.has(condition.field)) {
        groups.set(condition.field, []);
      }
      groups.get(condition.field)?.push(condition);
    }

    return groups;
  },
  conditionMatches = function conditionMatches(
    note: Note,
    condition: FilterCondition,
    searchColumns: readonly TableColumn[],
    getColumn: ColumnLookup,
  ): boolean {
    if (condition.field === "all") {
      return matchesSearchQuery(note, condition.value, searchColumns);
    }

    const column = getColumn(condition.field);

    if (!column) {
      return true;
    }

    if (column.isTags) {
      return matchesTagFilter(note, condition.value);
    }

    return matchesFilterValue(
      valueToString(note, column.key, getColumn),
      condition.value,
      column.matchMode,
      { multiple: false, normalizeFilterValue: column.normalize },
    );
  },
  // The All notes screen's collection sort: collection sidebar order, then each
  // Collection's own note order. Direction reverses only the collection blocks,
  // So descending still reads naturally inside a collection.
  sortNotesByCollection = function sortNotesByCollection(
    noteList: Note[],
    direction: SortDirection,
  ): Note[] {
    return [...noteList].sort((left, right) => {
      const leftCollection = Number(left.collection_order),
        rightCollection = Number(right.collection_order);
      let leftOrder, rightOrder;
      if (Number.isFinite(leftCollection)) {
        leftOrder = leftCollection;
      } else {
        leftOrder = Number.MAX_SAFE_INTEGER;
      }

      if (Number.isFinite(rightCollection)) {
        rightOrder = rightCollection;
      } else {
        rightOrder = Number.MAX_SAFE_INTEGER;
      }

      if (leftOrder !== rightOrder) {
        if (direction === "desc") {
          return rightOrder - leftOrder;
        }
        return leftOrder - rightOrder;
      }

      return noteOrderValue(left) - noteOrderValue(right) || left.id - right.id;
    });
  };

export const serializeConditions = function serializeConditions(
    conditions: readonly FilterCondition[] | null | undefined,
  ): string {
    return (conditions ?? [])
      .map((condition) => {
        let text;
        if (condition.negated) {
          text = "!";
        } else {
          text = "";
        }
        return `${encodeURIComponent(condition.field)}:${text}${encodeURIComponent(condition.value)}`;
      })
      .join(";");
  },
  parseConditionsParam = function parseConditionsParam(
    raw: unknown,
  ): FilterCondition[] {
    const parsed: FilterCondition[] = [];

    for (const part of textValue(raw ?? "").split(";")) {
      const separator = part.indexOf(":");

      if (separator <= 0) {
        continue;
      }

      {
        const field = decodeURIComponent(
          part.slice(0, separator),
        ) as FilterField;
        let value = part.slice(separator + 1),
          negated = false;

        if (value.startsWith("!")) {
          negated = true;
          value = value.slice(1);
        }

        try {
          value = decodeURIComponent(value);
        } catch {
          continue;
        }

        if (value.trim()) {
          parsed.push(makeCondition(field, value.trim(), negated));
        }
      }
    }

    return parsed;
  },
  noteOrderValue = function noteOrderValue(note: Note): number {
    const value = Number(note.display_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  filterNotesByConditions = function filterNotesByConditions(
    noteList: Note[],
    conditions: readonly FilterCondition[] | null | undefined,
    searchColumns: readonly TableColumn[],
    { columns = null }: { columns?: readonly TableColumn[] | null } = {},
  ): Note[] {
    if (!conditions?.length) {
      return noteList;
    }

    const groups = groupConditions(conditions),
      getColumn = makeColumnLookup(columns);

    return noteList.filter((note) => {
      for (const list of groups.values()) {
        const positives = list.filter((condition) => !condition.negated);

        if (
          positives.length > 0 &&
          !positives.some((condition) =>
            conditionMatches(note, condition, searchColumns, getColumn),
          )
        ) {
          return false;
        }

        for (const condition of list) {
          if (
            condition.negated &&
            conditionMatches(note, condition, searchColumns, getColumn)
          ) {
            return false;
          }
        }
      }

      return true;
    });
  },
  // Which columns each row matched, so the table can mark the terms instead of
  // Leaving the collector to guess why a row is there.
  marksForNote = function marksForNote(
    note: Note,
    conditions: readonly FilterCondition[] | null | undefined,
    searchColumns: readonly TableColumn[],
    { normalized = false }: { normalized?: boolean } = {},
  ): Record<string, string[]> {
    const marks: Record<string, string[]> = {},
      add = (key: string, term: string): void => {
        const list = marks[key] ?? [];
        marks[key] = list;
        if (!list.includes(term)) {
          list.push(term);
        }
      };

    for (const condition of conditions ?? []) {
      if (condition.negated) {
        continue;
      }

      if (!conditionMatches(note, condition, searchColumns, getTableColumn)) {
        continue;
      }

      if (condition.field === "all") {
        const terms = String(condition.value)
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);

        for (const term of terms) {
          for (const column of searchColumns) {
            if (columnSearchMatches(note, column, term)) {
              add(column.key, term);

              // Find asks for the normalised spelling too: `2300` finds
              // `2,300`, and a row tinted with no visible mark reads as a bug.
              // Filters keep their existing raw-term marks.
              if (normalized && column.normalize) {
                const normalizedTerm = String(column.normalize(term)).trim();

                if (normalizedTerm && normalizedTerm !== term) {
                  add(column.key, normalizedTerm);
                }
              }
            }
          }
        }
      } else {
        add(condition.field, condition.value);
      }
    }

    return marks;
  },
  sortNotesBySort = function sortNotesBySort(
    noteList: Note[],
    key: string,
    direction: SortDirection,
    { columns = null }: { columns?: readonly TableColumn[] | null } = {},
  ): Note[] {
    const getColumn = makeColumnLookup(columns),
      candidate = getColumn(key);
    let sortable = candidate != null && candidate.sortable !== false,
      sortKey = defaultSortKey,
      sortDirection: SortDirection;

    if (sortable && !columns) {
      sortable = validSortKeys.has(key);
    }
    if (sortable) {
      sortKey = key;
    }

    if (direction === "desc") {
      sortDirection = "desc";
    } else {
      sortDirection = "asc";
    }

    if (sortKey === defaultSortKey) {
      return [...noteList].sort((left, right) => {
        const orderResult = noteOrderValue(left) - noteOrderValue(right),
          result = orderResult || left.id - right.id;
        if (sortDirection === "asc") {
          return result;
        }
        return -result;
      });
    }

    {
      const sortValue = getColumn(sortKey)?.sortValue ?? null,
        // Ordering on the printed text is wrong the moment a column carries a
        // Number or a date (`1917` vs `01/01/1917`, `1,000 Lei` vs `100 Lei`), so
        // A column that can be read declares its own comparable value. Read both
        // Once per note: a comparator would run the column's parser O(n log n)
        // Times instead of n.
        decorated = noteList.map((note) => {
          let valueValue;
          if (sortValue) {
            valueValue = sortValue(note);
          } else {
            valueValue = null;
          }
          return {
            note,
            text: valueToString(note, sortKey, getColumn).toLowerCase(),
            value: valueValue,
          };
        });

      decorated.sort((left, right) => {
        const leftValue = left.value,
          rightValue = right.value;

        if (
          leftValue == null ||
          Number.isNaN(leftValue) ||
          rightValue == null ||
          Number.isNaN(rightValue)
        ) {
          const leftMissing = leftValue == null || Number.isNaN(leftValue),
            rightMissing = rightValue == null || Number.isNaN(rightValue);

          if (leftMissing && rightMissing) {
            // Both unreadable: fall back to the printed text, in the same
            // Direction, so a column of free-form values still reverses.
            const result = rowSortCollator.compare(left.text, right.text);
            if (sortDirection === "asc") {
              return result;
            }
            return -result;
          }

          // An unreadable value is an absence, not a smallest value: it sits at
          // The end in both directions instead of leading "sorted by date".
          if (leftMissing) {
            return 1;
          }
          return -1;
        }

        {
          let result;
          if (leftValue === rightValue) {
            result = rowSortCollator.compare(left.text, right.text);
          } else {
            result = leftValue - rightValue;
          }

          if (sortDirection === "asc") {
            return result;
          }
          return -result;
        }
      });

      return decorated.map((entry) => entry.note);
    }
  },
  // One composition for both note tables: optional collection scope, then the
  // Filter chips, then the order. `collectionSortKey` names the key that means
  // "group by collection" on the All notes screen; the Table screen leaves it
  // Null and sorts by its own display order.
  applyNoteView = function applyNoteView(
    noteList: Note[],
    {
      collectionId = null,
      collectionSortKey = null,
      conditions = [],
      searchColumns = dataColumns,
      sortDirection = "asc",
      sortKey = defaultSortKey,
    }: {
      collectionId?: number | null;
      collectionSortKey?: string | null;
      conditions?: readonly FilterCondition[];
      searchColumns?: readonly TableColumn[];
      sortDirection?: SortDirection;
      sortKey?: string | null;
    } = {},
  ): Note[] {
    let scoped, filtered;
    if (collectionId == null) {
      scoped = noteList;
    } else {
      scoped = noteList.filter((note) => note.collection_id === collectionId);
    }

    filtered = filterNotesByConditions(scoped, conditions, searchColumns);

    if (
      collectionSortKey != null &&
      (!sortKey || sortKey === collectionSortKey)
    ) {
      return sortNotesByCollection(filtered, sortDirection);
    }

    return sortNotesBySort(filtered, sortKey ?? defaultSortKey, sortDirection);
  },
  // Clicking a tag in either table applies it as a Tags chip. A plain click adds
  // To the current Tags chips; Shift replaces them.
  addTagCondition = function addTagCondition(
    conditions: FilterCondition[],
    tagName: string,
    { replace = false }: { replace?: boolean } = {},
  ): FilterCondition[] {
    let others;
    if (replace) {
      others = conditions.filter(
        (condition) => condition.field !== tagsColumnKey,
      );
    } else {
      others = conditions;
    }

    if (
      others.some(
        (condition) =>
          condition.field === tagsColumnKey &&
          !condition.negated &&
          condition.value.toLowerCase() === tagName.toLowerCase(),
      )
    ) {
      return others;
    }

    return [...others, makeCondition(tagsColumnKey as FilterField, tagName)];
  };
