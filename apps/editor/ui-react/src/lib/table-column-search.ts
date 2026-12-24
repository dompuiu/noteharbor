// All-fields search over the Table screen's data columns.

import type DomainTypes from "../types/domain";
import tableColumnModelModule from "./table-column-model";
import textValue from "./text";

const { dataColumns } = tableColumnModelModule,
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
  doesColumnSearchValueMatch = function doesColumnSearchValueMatch(
    column: DomainTypes.TableColumn,
    value: string,
    needle: string,
  ): boolean {
    // Denominations are stored with thousands separators, so the query goes
    // Through the same normaliser as the column filter: `1000` finds `$1,000`.
    if (column.normalize) {
      return column
        .normalize(value)
        .toLowerCase()
        .includes(column.normalize(needle).toLowerCase());
    }
    return value.toLowerCase().includes(needle);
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
      columnSearchValue(note, column),
      needle,
    );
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
  tableColumnSearchModule = {
    columnSearchMatches: doesColumnSearchMatches,
    matchesSearchQuery: doesMatchSearchQuery,
    noteField,
  };

export default tableColumnSearchModule;
