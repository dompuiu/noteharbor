// All-fields search over the Table screen's data columns.

import type DomainTypes from "../types/domain";
/* oxlint-disable eslint/one-var -- formatter splits combined declarations */
// oxlint-disable eslint/one-var -- formatter splits combined declarations
import tableColumnModelModule from "./table-column-model";
import textValue from "./text";

interface CompiledSearchTerm {
  readonly needle: string;
}

interface CompiledSearchQuery {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly terms: readonly CompiledSearchTerm[];
}

type NoteColumnValueCache = Map<string, string>;

const { dataColumns } = tableColumnModelModule,
  noteColumnValueCaches = new WeakMap<object, NoteColumnValueCache>(),
  /**
  Column keys are dynamic (they come from the table model), so read the wire
  shape through one string-keyed view instead of repeating the cast.
  */
  noteField = function noteField(note: DomainTypes.Note, key: string): unknown {
    return Reflect.get(note, key);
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
  normalizeSearchBlob = function normalizeSearchBlob(
    column: DomainTypes.TableColumn,
    value: string,
  ): string {
    if (column.normalize) {
      return column.normalize(value).toLowerCase();
    }
    return value.toLowerCase();
  },
  getColumnSearchValue = function getColumnSearchValue(
    note: DomainTypes.Note,
    column: DomainTypes.TableColumn,
  ): string {
    const existing = noteColumnValueCaches.get(note),
      cache = existing ?? new Map<string, string>();
    if (!existing) {
      noteColumnValueCaches.set(note, cache);
    }
    const cached = cache.get(column.key);
    if (cached !== undefined) {
      return cached;
    }
    const value = normalizeSearchBlob(column, columnSearchValue(note, column));
    cache.set(column.key, value);
    return value;
  },
  compileSearchTerms = function compileSearchTerms(
    query?: string,
  ): readonly CompiledSearchTerm[] {
    return (query ?? "")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((needle) => ({ needle }));
  },
  compileSearchQuery = function compileSearchQuery(
    query?: string,
    columns: readonly DomainTypes.TableColumn[] = dataColumns,
  ): CompiledSearchQuery {
    return {
      columns,
      terms: compileSearchTerms(query),
    };
  },
  normalizedNeedleForColumn = function normalizedNeedleForColumn(
    column: DomainTypes.TableColumn,
    term: CompiledSearchTerm,
  ): string {
    if (column.normalize) {
      return column.normalize(term.needle).toLowerCase();
    }
    return term.needle;
  },
  doesColumnSearchValueMatch = function doesColumnSearchValueMatch(
    column: DomainTypes.TableColumn,
    value: string,
    term: CompiledSearchTerm,
  ): boolean {
    return value.includes(normalizedNeedleForColumn(column, term));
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
    return doesColumnSearchValueMatch(
      column,
      getColumnSearchValue(note, column),
      { needle },
    );
  },
  // eslint-disable-next-line max-lines-per-function -- small search matcher
  doesMatchCompiledSearchQuery = function doesMatchCompiledSearchQuery(
    note: DomainTypes.Note,
    query: CompiledSearchQuery,
  ): boolean {
    const { columns, terms } = query;
    if (terms.length === 0) {
      return true;
    }

    // oxlint-disable unicorn-js/consistent-arrow-return-style -- multiline implicit return is readable here
    return terms.every((term) =>
      columns.some((column) =>
        doesColumnSearchValueMatch(
          column,
          getColumnSearchValue(note, column),
          term,
        ),
      ),
    );
    // oxlint-enable unicorn-js/consistent-arrow-return-style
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
  tableColumnSearchModule = {
    columnSearchMatches: doesColumnSearchMatches,
    compileSearchQuery,
    doesMatchCompiledSearchQuery,
    matchesSearchQuery: doesMatchSearchQuery,
    noteField,
  };

export default tableColumnSearchModule;
