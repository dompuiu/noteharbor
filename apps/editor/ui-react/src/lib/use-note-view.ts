import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";
import { useDeferredValue } from "react";

interface UseNoteViewOptions {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notes: readonly DomainTypes.Note[];
  readonly removedNoteIds?: readonly number[];
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly visibleColumnKeys: readonly string[];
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
  useDeferredNoteView = function useDeferredNoteView(
    paintedView: {
      readonly conditions: readonly DomainTypes.FilterCondition[];
      readonly notes: readonly DomainTypes.Note[];
    },
    notes: readonly DomainTypes.Note[],
    removedNoteIds: readonly number[],
  ): {
    deferredConditions: readonly DomainTypes.FilterCondition[];
    deferredOrderedNotes: readonly DomainTypes.Note[];
    rowsPending: boolean;
  } {
    const deferredView = useDeferredValue(paintedView),
      liveNoteIds = new Set(notes.map((note) => note.id)),
      removedIds = new Set(removedNoteIds);
    {
      // A note moved off this table leaves the urgent list at once, but the
      // Deferred row set can still carry it while the toast is already on screen.
      // Prune explicitly removed notes that are gone from the urgent list so a
      // Moved row never trails its own confirmation; return the deferred list
      // Untouched otherwise so ordinary edits and filter changes stay deferred.
      const deferredOrderedNotes = pruneDeferredNotes(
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
  }: UseNoteViewOptions): {
    deferredConditions: readonly DomainTypes.FilterCondition[];
    deferredOrderedNotes: readonly DomainTypes.Note[];
    lastVisibleDataColumnKey: string | undefined;
    orderedNotes: readonly DomainTypes.Note[];
    reorderHint: string | undefined;
    reorderRail: boolean;
    rowsPending: boolean;
    searchColumns: readonly DomainTypes.TableColumn[];
    visibleColumns: readonly DomainTypes.TableColumn[];
  } {
    // The All-fields chip searches only the columns the collector can see, so a
    // Hidden column can never keep hiding rows.
    const lastVisibleDataColumnKey =
        resolveLastVisibleDataColumnKey(visibleColumnKeys),
      searchColumns = searchColumnsFor(visibleColumnKeys),
      visibleColumns: readonly DomainTypes.TableColumn[] = columnsVisibleIn(
        tableColumns,
        visibleColumnKeys,
      );
    {
      // Derive the row pass's search columns here instead of reusing the value
      // Returned below: that keeps the returned columns keyed only to the visible
      // Column choice, so a filter change does not re-render every note row.
      const orderedNotes = applyNoteView(notes, {
        conditions,
        searchColumns: searchColumnsFor(visibleColumnKeys),
        sortDirection,
        sortKey,
      });
      {
        // The painted row list and the marks that explain it lag one step behind
        // The Filter state, together: input, chips and counts stay instant while
        // The Heavy row re-mount happens in a background render. Deferring them
        // As one Value keeps a commit to a single repaint of the new row set.
        const paintedView = { conditions, notes: orderedNotes };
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
              isReorderRail = deferredConditions.length === 0 && isDefaultOrder,
              // The footer names the reorder action only while the grips are on
              // Screen. When the view has no manual order to show, it names what
              // Is in the way instead of pointing at handles that are not there.
              // An empty view has nothing to reorder, so it names nothing at all.
              reorderHint = reorderHintFor(
                deferredOrderedNotes.length,
                deferredConditions.length,
                isReorderRail,
              );

            return {
              deferredConditions,
              deferredOrderedNotes,
              lastVisibleDataColumnKey,
              orderedNotes,
              reorderHint,
              reorderRail: isReorderRail,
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
