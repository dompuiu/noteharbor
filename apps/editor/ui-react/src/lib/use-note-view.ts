import { useDeferredValue, useMemo } from "react";
import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

interface UseNoteViewOptions {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notes: readonly DomainTypes.Note[];
  readonly removedNoteIds?: readonly number[];
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly visibleColumnKeys: readonly string[];
}

interface PaintedNoteView {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notes: readonly DomainTypes.Note[];
}

interface DeferredNoteViewResult {
  readonly deferredConditions: readonly DomainTypes.FilterCondition[];
  readonly deferredOrderedNotes: readonly DomainTypes.Note[];
  readonly rowsPending: boolean;
}

interface DeferredNoteViewOptions {
  readonly notes: readonly DomainTypes.Note[];
  readonly removedNoteIds: readonly number[];
}

interface NoteViewColumns {
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly visibleColumns: readonly DomainTypes.TableColumn[];
}

interface NoteViewResult {
  readonly deferredConditions: readonly DomainTypes.FilterCondition[];
  readonly deferredOrderedNotes: readonly DomainTypes.Note[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly reorderHint: string | undefined;
  readonly reorderRail: boolean;
  readonly rowsPending: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly visibleColumns: readonly DomainTypes.TableColumn[];
}

const {
    columnsVisibleIn,
    defaultSortKey,
    getTableColumn,
    hideableDataColumns,
    searchColumnsFor,
    tableColumns,
  } = tableColumnsModule,
  { applyNoteView } = noteViewModule,
  EMPTY_REMOVED_NOTE_IDS: readonly number[] = [],
  resolveLastVisibleDataColumnKey = function resolveLastVisibleDataColumnKey(
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    // The one field column that must stay visible: once it is alone, its
    // Checkbox is disabled so the collector cannot reduce the table to
    // Identity columns only.
    const visibleDataKeys = hideableDataColumns
      .filter((column: { readonly key: string }) =>
        visibleColumnKeys.includes(column.key),
      )
      .map((column: { readonly key: string }) => column.key);

    if (visibleDataKeys.length === 1) {
      return visibleDataKeys[0];
    }
    return undefined;
  },
  pruneDeferredNotes = function pruneDeferredNotes(
    notes: readonly DomainTypes.Note[],
    liveNoteIds: Readonly<Set<number>>,
    removedIds: Readonly<Set<number>>,
  ): readonly DomainTypes.Note[] {
    const isGone = (note: DomainTypes.Note): boolean =>
      removedIds.has(note.id) && !liveNoteIds.has(note.id);

    if (notes.some((note) => isGone(note))) {
      return notes.filter((note) => !isGone(note));
    }
    return notes;
  },
  useNoteIdSet = function useNoteIdSet(
    notes: readonly DomainTypes.Note[],
  ): Readonly<Set<number>> {
    return useMemo(() => new Set(notes.map((note) => note.id)), [notes]);
  },
  useRemovedIdSet = function useRemovedIdSet(
    removedNoteIds: readonly number[],
  ): Readonly<Set<number>> {
    return useMemo(() => new Set(removedNoteIds), [removedNoteIds]);
  },
  // A note moved off this table leaves the urgent list at once, but the
  // Deferred row set can still carry it while the toast is already on screen.
  // Prune explicitly removed notes that are gone from the urgent list so a
  // Moved row never trails its own confirmation; return the deferred list
  // Untouched otherwise so ordinary edits and filter changes stay deferred.
  useDeferredNoteView = function useDeferredNoteView(
    paintedView: PaintedNoteView,
    options: DeferredNoteViewOptions,
  ): DeferredNoteViewResult {
    const deferredView = useDeferredValue(paintedView),
      liveNoteIds = useNoteIdSet(options.notes),
      removedIds = useRemovedIdSet(options.removedNoteIds),
      deferredOrderedNotes = useMemo(
        () => pruneDeferredNotes(deferredView.notes, liveNoteIds, removedIds),
        [deferredView.notes, liveNoteIds, removedIds],
      );

    return {
      deferredConditions: deferredView.conditions,
      deferredOrderedNotes,
      rowsPending: deferredView !== paintedView,
    };
  },
  reorderHintFor = function reorderHintFor(
    noteCount: number,
    conditionCount: number,
    isReorderRail: boolean,
  ): string | undefined {
    if (noteCount === 0) {
      return undefined;
    }
    if (isReorderRail) {
      return "Drag the handle or press Alt+Up/Down to reorder";
    }
    if (conditionCount > 0) {
      return "Clear filters to reorder";
    }
    const sortLabel = getTableColumn(defaultSortKey)?.label ?? "#";
    return `Sort by ${sortLabel} ascending to reorder`;
  },
  // Derive the row pass's search columns here instead of reusing the value
  // Returned by the view: that keeps the returned columns keyed only to the
  // Visible column choice, so a filter change does not re-render every note row.
  useNoteViewColumns = function useNoteViewColumns(
    visibleColumnKeys: readonly string[],
  ): NoteViewColumns {
    return useMemo((): NoteViewColumns => {
      const columns: NoteViewColumns = {
        lastVisibleDataColumnKey:
          resolveLastVisibleDataColumnKey(visibleColumnKeys),
        searchColumns: searchColumnsFor(visibleColumnKeys),
        visibleColumns: columnsVisibleIn(tableColumns, visibleColumnKeys),
      };
      return columns;
    }, [visibleColumnKeys]);
  },
  useOrderedNotes = function useOrderedNotes(
    options: UseNoteViewOptions,
    searchColumns: readonly DomainTypes.TableColumn[],
  ): readonly DomainTypes.Note[] {
    const { conditions, notes, sortDirection, sortKey } = options;
    // oxlint-disable-next-line react/preserve-manual-memoization, eslint/arrow-body-style, unicorn-js/consistent-arrow-return-style -- T258: memoize filter/sort work
    // oxfmt-ignore
    return useMemo(() => applyNoteView(notes, { conditions, searchColumns, sortDirection, sortKey }), [conditions, notes, searchColumns, sortDirection, sortKey]);
  },
  useReorderHintValue = function useReorderHintValue(
    deferredView: DeferredNoteViewResult,
    isReorderRail: boolean,
  ): string | undefined {
    const noteCount = deferredView.deferredOrderedNotes.length,
      conditionCount = deferredView.deferredConditions.length;
    // oxlint-disable-next-line react/preserve-manual-memoization -- T258: stable hint value
    return useMemo(
      () => reorderHintFor(noteCount, conditionCount, isReorderRail),
      [conditionCount, isReorderRail, noteCount],
    );
  },
  // The table's view of the list: the columns it searches and paints, the sorted
  // And filtered rows, and the deferred copy the rows render from. Inputs, chips
  // And counts stay instant while the heavy row set lands in a background
  // Render.
  // eslint-disable-next-line max-lines-per-function -- hook composes memoized view pieces
  useNoteView = function useNoteView(
    options: UseNoteViewOptions,
  ): NoteViewResult {
    const removedNoteIds = options.removedNoteIds ?? EMPTY_REMOVED_NOTE_IDS,
      columns = useNoteViewColumns(options.visibleColumnKeys),
      orderedNotes = useOrderedNotes(options, columns.searchColumns),
      paintedView = useMemo<PaintedNoteView>(
        () => ({ conditions: options.conditions, notes: orderedNotes }),
        [options.conditions, orderedNotes],
      ),
      deferredView = useDeferredNoteView(paintedView, {
        notes: options.notes,
        removedNoteIds,
      }),
      isDefaultOrder =
        options.sortKey === defaultSortKey && options.sortDirection === "asc",
      isReorderRail =
        deferredView.deferredConditions.length === 0 && isDefaultOrder,
      reorderHint = useReorderHintValue(deferredView, isReorderRail);

    return {
      deferredConditions: deferredView.deferredConditions,
      deferredOrderedNotes: deferredView.deferredOrderedNotes,
      lastVisibleDataColumnKey: columns.lastVisibleDataColumnKey,
      orderedNotes,
      reorderHint,
      reorderRail: isReorderRail,
      rowsPending: deferredView.rowsPending,
      searchColumns: columns.searchColumns,
      visibleColumns: columns.visibleColumns,
    };
  };
export default useNoteView;
