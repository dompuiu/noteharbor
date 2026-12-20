import type {
  FilterCondition,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";
import { useDeferredValue, useMemo } from "react";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

let {
    columnsVisibleIn,
    defaultSortKey,
    getTableColumn,
    hideableDataColumns,
    searchColumnsFor,
    tableColumns,
  } = tableColumnsModule,
  { applyNoteView } = noteViewModule;

interface UseNoteViewOptions {
  conditions: FilterCondition[];
  notes: Note[];
  removedNoteIds?: readonly number[];
  sortDirection: SortDirection;
  sortKey: string | undefined;
  visibleColumnKeys: string[];
}

const useNoteViewColumns = function useNoteViewColumns(
    visibleColumnKeys: string[],
  ) {
    const searchColumns = useMemo(
        () => searchColumnsFor(visibleColumnKeys),
        [visibleColumnKeys],
      ),
      visibleColumns = useMemo<TableColumn[]>(
        () => columnsVisibleIn(tableColumns, visibleColumnKeys),
        [visibleColumnKeys],
      ),
      // The one field column that must stay visible: once it is alone, its
      // Checkbox is disabled so the collector cannot reduce the table to
      // Identity columns only.
      lastVisibleDataColumnKey = useMemo(() => {
        const visibleDataKeys = hideableDataColumns
          .filter((column) => visibleColumnKeys.includes(column.key))
          .map((column) => column.key);

        if (visibleDataKeys.length === 1) {
          return visibleDataKeys[0];
        }
        return undefined;
      }, [visibleColumnKeys]);

    return { lastVisibleDataColumnKey, searchColumns, visibleColumns };
  },
  usePrunedDeferredNotes = function usePrunedDeferredNotes(
    notes: Note[],
    liveNoteIds: Set<number>,
    removedIds: Set<number>,
  ): Note[] {
    return useMemo(() => {
      const isGone = (note: Note) =>
        removedIds.has(note.id) && !liveNoteIds.has(note.id);

      if (notes.some(isGone)) {
        return notes.filter((note) => !isGone(note));
      }
      return notes;
    }, [notes, liveNoteIds, removedIds]);
  },
  useDeferredNoteView = function useDeferredNoteView(
    paintedView: { conditions: FilterCondition[]; notes: Note[] },
    notes: Note[],
    removedNoteIds: readonly number[],
  ) {
    const deferredView = useDeferredValue(paintedView),
      liveNoteIds = useMemo(
        () => new Set(notes.map((note) => note.id)),
        [notes],
      ),
      removedIds = useMemo(() => new Set(removedNoteIds), [removedNoteIds]);
    {
      // A note moved off this table leaves the urgent list at once, but the
      // Deferred row set can still carry it while the toast is already on screen.
      // Prune explicitly removed notes that are gone from the urgent list so a
      // Moved row never trails its own confirmation; return the deferred list
      // Untouched otherwise so ordinary edits and filter changes stay deferred.
      const deferredOrderedNotes = usePrunedDeferredNotes(
        deferredView.notes,
        liveNoteIds,
        removedIds,
      );

      return {
        deferredConditions: deferredView.conditions,
        deferredOrderedNotes,
        rowsPending: deferredView !== paintedView,
      };
    }
  },
  reorderHintFor = function reorderHintFor(
    noteCount: number,
    conditionCount: number,
    reorderRail: boolean,
  ): string | undefined {
    if (noteCount === 0) {
      return undefined;
    }
    if (reorderRail) {
      return "Drag the handle or press Alt+Up/Down to reorder";
    }
    if (conditionCount > 0) {
      return "Clear filters to reorder";
    }
    const sortLabel = getTableColumn(defaultSortKey)?.label ?? "#";
    return `Sort by ${sortLabel} ascending to reorder`;
  },
  // The table's view of the list: the columns it searches and paints, the sorted
  // And filtered rows, and the deferred copy the rows render from. Inputs, chips
  // And counts stay instant while the heavy row set lands in a background
  // Render.
  useNoteView = function useNoteView({
    conditions,
    notes,
    removedNoteIds = [],
    sortDirection,
    sortKey,
    visibleColumnKeys,
  }: UseNoteViewOptions) {
    // The All-fields chip searches only the columns the collector can see, so a
    // Hidden column can never keep hiding rows.
    const { lastVisibleDataColumnKey, searchColumns, visibleColumns } =
      useNoteViewColumns(visibleColumnKeys);
    {
      const orderedNotes = useMemo(
        () =>
          applyNoteView(notes, {
            conditions,
            searchColumns,
            sortDirection,
            sortKey,
          }),
        [conditions, notes, searchColumns, sortDirection, sortKey],
      );
      {
        // The painted row list and the marks that explain it lag one step behind
        // The Filter state, together: input, chips and counts stay instant while
        // The Heavy row re-mount happens in a background render. Deferring them
        // As one Value keeps a commit to a single repaint of the new row set.
        const paintedView = useMemo(
          () => ({ conditions, notes: orderedNotes }),
          [conditions, orderedNotes],
        );
        {
          const { deferredConditions, deferredOrderedNotes, rowsPending } =
            useDeferredNoteView(paintedView, notes, removedNoteIds);
          {
            // Follow the painted view: flipping the drag handles off in the
            // Urgent render would repaint every old row before the filtered list
            // Lands. This is the view fact behind the grips: does the current
            // View have a manual order to show at all?
            const isDefaultOrder =
                sortKey === defaultSortKey && sortDirection === "asc",
              reorderRail = deferredConditions.length === 0 && isDefaultOrder,
              // The footer names the reorder action only while the grips are on
              // Screen. When the view has no manual order to show, it names what
              // Is in the way instead of pointing at handles that are not there.
              // An empty view has nothing to reorder, so it names nothing at all.
              reorderHint = reorderHintFor(
                deferredOrderedNotes.length,
                deferredConditions.length,
                reorderRail,
              );

            return {
              deferredConditions,
              deferredOrderedNotes,
              lastVisibleDataColumnKey,
              orderedNotes,
              reorderHint,
              reorderRail,
              rowsPending,
              searchColumns,
              visibleColumns,
            };
          }
        }
      }
    }
  };

export default useNoteView;
