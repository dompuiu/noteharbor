import type DomainTypes from "../types/domain";
import noteViewFiltersModule from "./note-view-filters";
import tableColumnsModule from "./table-columns";

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

interface MarkContext {
  readonly getColumn: ColumnLookup;
  readonly marks: Readonly<Record<string, readonly string[]>>;
  readonly normalized: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface MarksForNoteOptions {
  readonly normalized?: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

// Which columns each row matched, so the table can mark the terms instead of
// Leaving the collector to guess why a row is there.
const { doesConditionMatch } = noteViewFiltersModule,
  { columnSearchMatches, getTableColumn } = tableColumnsModule,
  addMark = function addMark(
    marks: Readonly<Record<string, readonly string[]>>,
    key: string,
    term: string,
  ): void {
    const list = marks[key] ?? [];
    if (!list.includes(term)) {
      Reflect.set(marks, key, [...list, term]);
    }
  },
  addNormalizedMark = function addNormalizedMark(
    column: DomainTypes.TableColumn,
    term: string,
    context: MarkContext,
  ): void {
    if (!context.normalized || !column.normalize) {
      return;
    }
    const normalizedTerm = column.normalize(term).trim();

    if (normalizedTerm && normalizedTerm !== term) {
      addMark(context.marks, column.key, normalizedTerm);
    }
  },
  markTermMatches = function markTermMatches(
    note: DomainTypes.Note,
    term: string,
    context: MarkContext,
  ): void {
    const matchingColumns = context.searchColumns.filter((column) =>
      columnSearchMatches(note, column, term),
    );

    for (const column of matchingColumns) {
      addMark(context.marks, column.key, term);

      // Find asks for the normalised spelling too: `2300` finds
      // `2,300`, and a row tinted with no visible mark reads as a bug.
      // Filters keep their existing raw-term marks.
      addNormalizedMark(column, term, context);
    }
  },
  markAllCondition = function markAllCondition(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: MarkContext,
  ): void {
    const terms = condition.value.toLowerCase().split(/\s+/).filter(Boolean);

    for (const term of terms) {
      markTermMatches(note, term, context);
    }
  },
  markCondition = function markCondition(
    note: DomainTypes.Note,
    condition: DomainTypes.FilterCondition,
    context: MarkContext,
  ): void {
    if (condition.negated || !doesConditionMatch(note, condition, context)) {
      return;
    }

    if (condition.field !== "all") {
      addMark(context.marks, condition.field, condition.value);
      return;
    }

    markAllCondition(note, condition, context);
  },
  marksForNote = function marksForNote(
    note: DomainTypes.Note,
    conditions: readonly DomainTypes.FilterCondition[] | undefined,
    { normalized = false, searchColumns }: MarksForNoteOptions,
  ): Record<string, readonly string[]> {
    const marks: Record<string, string[]> = {},
      conditionList = conditions ?? [],
      context: MarkContext = {
        getColumn: getTableColumn,
        marks,
        normalized,
        searchColumns,
      };

    for (const condition of conditionList) {
      markCondition(note, condition, context);
    }

    return marks;
  },
  noteViewMarksModule = {
    marksForNote,
  };

export default noteViewMarksModule;
