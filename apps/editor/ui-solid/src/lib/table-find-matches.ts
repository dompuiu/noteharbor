import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

interface MatchOptions {
  readonly allRows: readonly DomainTypes.Note[];
  readonly hasActiveFilters: boolean;
  readonly rows: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface MatchState {
  readonly canSearchAll: boolean;
  readonly marksByNoteId: Map<number, Record<string, readonly string[]>>;
  readonly matches: readonly DomainTypes.Note[];
  readonly queryActive: boolean;
}

const { matchesSearchQuery } = tableColumnsModule,
  { marksForNote } = noteViewModule,
  findMatches = function findMatches(
    options: Readonly<MatchOptions>,
    query: string,
    isQueryActive: boolean,
  ): readonly DomainTypes.Note[] {
    if (!isQueryActive) {
      return [];
    }
    return options.rows.filter((note) =>
      matchesSearchQuery(note, query, options.searchColumns),
    );
  },
  markEntryFor = function markEntryFor(
    note: DomainTypes.Note,
    options: Readonly<MatchOptions>,
    condition: Readonly<DomainTypes.FilterCondition>,
  ): readonly [number, Record<string, readonly string[]>] {
    return [
      note.id,
      marksForNote(note, [condition], {
        normalized: true,
        searchColumns: options.searchColumns,
      }),
    ];
  },
  marksForMatches = function marksForMatches(
    matches: readonly DomainTypes.Note[],
    options: Readonly<MatchOptions>,
    query: string,
  ): Map<number, Record<string, readonly string[]>> {
    const condition: DomainTypes.FilterCondition = {
      field: "all",
      id: "find",
      negated: false,
      value: query,
    };
    return new Map(
      matches.map((note) => markEntryFor(note, options, condition)),
    );
  },
  hasAllRowsMatch = function hasAllRowsMatch(
    options: Readonly<MatchOptions>,
    query: string,
  ): boolean {
    return options.allRows.some((note) =>
      matchesSearchQuery(note, query, options.searchColumns),
    );
  },
  resolveFindMatches = function resolveFindMatches(
    options: Readonly<MatchOptions>,
    isOpen: boolean,
    query: string,
  ): MatchState {
    const trimmed = query.trim(),
      isQueryActive = isOpen && trimmed.length > 0,
      matches = findMatches(options, query, isQueryActive),
      marksByNoteId = marksForMatches(matches, options, query),
      canSearchAll =
        isQueryActive &&
        options.hasActiveFilters &&
        matches.length === 0 &&
        hasAllRowsMatch(options, query);
    return { canSearchAll, marksByNoteId, matches, queryActive: isQueryActive };
  },
  resolveCurrentIndex = function resolveCurrentIndex(
    matches: readonly DomainTypes.Note[],
    position: number,
  ): number {
    if (matches.length > 0) {
      return Math.max(position, 0);
    }
    return -1;
  },
  resolveCurrentMatchId = function resolveCurrentMatchId(
    matches: readonly DomainTypes.Note[],
    index: number,
  ): number | undefined {
    if (index < 0) {
      return undefined;
    }
    return matches[index].id;
  },
  tableFindMatchesModule = {
    resolveCurrentIndex,
    resolveCurrentMatchId,
    resolveFindMatches,
  };

export default tableFindMatchesModule;
