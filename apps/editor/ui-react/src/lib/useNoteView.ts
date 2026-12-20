import type {
  FilterCondition,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";
import {
  columnsVisibleIn,
  defaultSortKey,
  getTableColumn,
  hideableDataColumns,
  searchColumnsFor,
  tableColumns,
} from "./tableColumns";
import { useDeferredValue, useMemo } from "react";
import { applyNoteView } from "./noteView";

interface UseNoteViewOptions {
  conditions: FilterCondition[];
  notes: Note[];
  removedNoteIds?: readonly number[];
  sortDirection: SortDirection;
  sortKey: string | undefined;
  visibleColumnKeys: string[];
}

// The table's view of the list: the columns it searches and paints, the sorted
// And filtered rows, and the deferred copy the rows render from. Inputs, chips
// And counts stay instant while the heavy row set lands in a background
// Render.
export const useNoteView = function useNoteView({
  conditions,
  notes,
  removedNoteIds = [],
  sortDirection,
  sortKey,
  visibleColumnKeys,
}: UseNoteViewOptions) {
  // The All-fields chip searches only the columns the collector can see, so a
  // Hidden column can never keep hiding rows.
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
    // The painted row list and the marks that explain it lag one step behind the
    // Filter state, together: input, chips and counts stay instant while the
    // Heavy row re-mount happens in a background render. Deferring them as one
    // Value keeps a commit to a single repaint of the new row set. Everything
    // That reads note *identity* (selection, nav, slideshow) keeps using the
    // Urgent list.
    {
      const paintedView = useMemo(
          () => ({ conditions, notes: orderedNotes }),
          [conditions, orderedNotes],
        ),
        deferredView = useDeferredValue(paintedView),
        liveNoteIds = useMemo(
          () => new Set(notes.map((note) => note.id)),
          [notes],
        ),
        removedIds = useMemo(() => new Set(removedNoteIds), [removedNoteIds]);
      // A note moved off this table leaves the urgent list at once, but the
      // Deferred row set can still carry it while the toast is already on screen.
      // Prune explicitly removed notes that are gone from the urgent list so a
      // Moved row never trails its own confirmation; return the deferred list
      // Untouched otherwise so ordinary edits and filter changes stay deferred.
      {
        const deferredOrderedNotes = useMemo(() => {
            const isGone = (note: Note) =>
              removedIds.has(note.id) && !liveNoteIds.has(note.id);

            if (deferredView.notes.some(isGone)) {
              return deferredView.notes.filter((note) => !isGone(note));
            }
            return deferredView.notes;
          }, [deferredView.notes, liveNoteIds, removedIds]),
          deferredConditions = deferredView.conditions,
          rowsPending = deferredView !== paintedView,
          // Follow the painted view: flipping the drag handles off in the urgent
          // Render would repaint every old row before the filtered list lands. This is
          // The view fact behind the grips: does the current view have a manual order
          // To show at all?
          isDefaultOrder =
            sortKey === defaultSortKey && sortDirection === "asc",
          reorderRail = deferredConditions.length === 0 && isDefaultOrder,
          // The footer names the reorder action only while the grips are on screen.
          // When the view has no manual order to show, it names what is in the way
          // Instead of pointing at handles that are not there. An empty view has
          // Nothing to reorder, so it names nothing at all, whatever the sort.
          sortLabel = getTableColumn(defaultSortKey)?.label ?? "#";
        let reorderHint;
        if (deferredOrderedNotes.length === 0) {
          reorderHint = undefined;
        } else {
          if (reorderRail) {
            reorderHint = "Drag the handle or press Alt+Up/Down to reorder";
          } else {
            if (deferredConditions.length > 0) {
              reorderHint = "Clear filters to reorder";
            } else {
              reorderHint = `Sort by ${sortLabel} ascending to reorder`;
            }
          }
        }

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
};
