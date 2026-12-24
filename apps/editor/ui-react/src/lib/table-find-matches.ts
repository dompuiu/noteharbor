import { useDeferredValue, useMemo } from "react";
import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

interface FindCondition {
  readonly field: "all";
  readonly id: string;
  readonly negated: boolean;
  readonly value: string;
}

interface FilterMatchesOptions {
  readonly query: string;
  readonly queryActive: boolean;
  readonly rows: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface ResolveCanSearchAllOptions {
  readonly allRows: readonly DomainTypes.Note[];
  readonly condition: FindCondition;
  readonly hasActiveFilters: boolean;
  readonly matches: readonly DomainTypes.Note[];
  readonly queryActive: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface FindQueryState {
  readonly condition: FindCondition;
  readonly pending: boolean;
  readonly queryActive: boolean;
}

interface FindMatchesResult {
  readonly canSearchAll: boolean;
  readonly marksByNoteId: Map<number, Record<string, readonly string[]>>;
  readonly matches: readonly DomainTypes.Note[];
  readonly pending: boolean;
  readonly queryActive: boolean;
}

interface FindMatchOptions {
  readonly allRows: readonly DomainTypes.Note[];
  readonly hasActiveFilters: boolean;
  readonly rows: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

const { marksForNote } = noteViewModule,
  { matchesSearchQuery } = tableColumnsModule,
  resolveCurrentIndex = function resolveCurrentIndex(
    matches: readonly DomainTypes.Note[],
    currentPosition: number,
  ): number {
    if (matches.length > 0) {
      return Math.max(currentPosition, 0);
    }
    return -1;
  },
  resolveCurrentMatchId = function resolveCurrentMatchId(
    matches: readonly DomainTypes.Note[],
    currentIndex: number,
  ): number | undefined {
    if (currentIndex >= 0) {
      return matches[currentIndex].id;
    }
    return undefined;
  },
  collectFindMarks = function collectFindMarks(
    matches: readonly DomainTypes.Note[],
    condition: FindCondition,
    searchColumns: readonly DomainTypes.TableColumn[],
  ): Map<number, Record<string, readonly string[]>> {
    return new Map(
      matches.map(
        (note): readonly [number, ReturnType<typeof marksForNote>] => {
          const returnValue: [number, ReturnType<typeof marksForNote>] = [
            note.id,
            marksForNote(note, [condition], {
              normalized: true,
              searchColumns,
            }),
          ];
          return returnValue;
        },
      ),
    );
  },
  filterMatches = function filterMatches({
    query,
    queryActive,
    rows,
    searchColumns,
  }: FilterMatchesOptions): readonly DomainTypes.Note[] {
    if (!queryActive) {
      return [];
    }
    return rows.filter((note) =>
      matchesSearchQuery(note, query, searchColumns),
    );
  },
  canSearchAllNotes = function canSearchAllNotes({
    allRows,
    condition,
    hasActiveFilters,
    matches,
    queryActive,
    searchColumns,
  }: ResolveCanSearchAllOptions): boolean {
    if (!hasActiveFilters || !queryActive || matches.length > 0) {
      return false;
    }
    return allRows.some((note) =>
      matchesSearchQuery(note, condition.value, searchColumns),
    );
  },
  resolveDeferredQueryState = function resolveDeferredQueryState(
    isOpen: boolean,
    deferredQuery: string,
  ): FindQueryState {
    const isQueryActive = isOpen && deferredQuery.trim().length > 0;

    return {
      condition: {
        field: "all",
        id: "find",
        negated: false,
        value: deferredQuery,
      },
      pending: false,
      queryActive: isQueryActive,
    };
  },
  filterMatchesForState = function filterMatchesForState(
    options: FindMatchOptions,
    queryState: FindQueryState,
  ): readonly DomainTypes.Note[] {
    return filterMatches({
      query: queryState.condition.value,
      queryActive: queryState.queryActive,
      rows: options.rows,
      searchColumns: options.searchColumns,
    });
  },
  canSearchAllNotesFor = function canSearchAllNotesFor(
    options: FindMatchOptions,
    queryState: FindQueryState,
    matches: readonly DomainTypes.Note[],
  ): boolean {
    return canSearchAllNotes({
      allRows: options.allRows,
      condition: queryState.condition,
      hasActiveFilters: options.hasActiveFilters,
      matches,
      queryActive: queryState.queryActive,
      searchColumns: options.searchColumns,
    });
  },
  resolveFindMatches = function resolveFindMatches(
    options: FindMatchOptions,
    queryState: FindQueryState,
  ): FindMatchesResult {
    const matches = filterMatchesForState(options, queryState),
      marksByNoteId = collectFindMarks(
        matches,
        queryState.condition,
        options.searchColumns,
      ),
      canSearchAll = canSearchAllNotesFor(options, queryState, matches);

    return {
      canSearchAll,
      marksByNoteId,
      matches,
      pending: queryState.pending,
      queryActive: queryState.queryActive,
    };
  },
  resolveDeferredMatches = function resolveDeferredMatches(
    options: FindMatchOptions,
    isOpen: boolean,
    deferredQuery: string,
  ): FindMatchesResult {
    return resolveFindMatches(
      options,
      resolveDeferredQueryState(isOpen, deferredQuery),
    );
  },
  useFindMatches = function useFindMatches(
    options: FindMatchOptions,
    isOpen: boolean,
    query: string,
  ): FindMatchesResult {
    const deferredQuery = useDeferredValue(query),
      result = useMemo(
        (): FindMatchesResult =>
          resolveDeferredMatches(options, isOpen, deferredQuery),
        [deferredQuery, isOpen, options],
      );
    return {
      ...result,
      pending: isOpen && query.trim() !== deferredQuery.trim(),
    };
  },
  tableFindMatchesModule = {
    resolveCurrentIndex,
    resolveCurrentMatchId,
    useFindMatches,
  };

export default tableFindMatchesModule;
