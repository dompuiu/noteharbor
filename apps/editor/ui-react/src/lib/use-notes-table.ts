import type { FilterCondition, Note, TableColumn } from "../types/domain";
import { useLayoutEffect, useMemo, useState } from "react";
import noteRowModelModule from "./note-row-model";
import noteViewModule from "./note-view";
import tableCellsModule from "./table-cells";
import tableColumnsModule from "./table-columns";
import useColumnPan from "./use-column-pan";
import useDependencyVersion from "./use-dependency-version";
import useTableCursor from "./use-table-cursor";
import useTableFind from "./use-table-find";

let { cellClass, stickyCellAttributes } = tableCellsModule,
  {
    firstPinnedEndKey,
    lastStickyKey,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
  } = tableColumnsModule,
  { buildNoteRowModel } = noteRowModelModule,
  { marksForNote } = noteViewModule,
  minTableWidth = 1200,
  tableGutterWidth = 14,
  // The controller both note tables share: the virtualized cursor, find, column
  // Geometry, the pan gesture and the row models. The screen supplies the rows,
  // The visible columns and the focus/search callbacks; the module owns the rest.
  marksForConditions = function marksForConditions(
    note: Note,
    conditions: readonly FilterCondition[],
    searchColumns: readonly TableColumn[],
  ) {
    if (conditions.length > 0) {
      return marksForNote(note, conditions, { searchColumns });
    }
    return undefined;
  },
  createRowModelLookup = function createRowModelLookup({
    columnWidths,
    columns,
    conditions,
    firstPinnedEndColumnKey,
    lastStickyColumnKey,
    notesById,
    searchColumns,
    stickyLeftByColumn,
    stickyRightByColumn,
  }: {
    columnWidths: Record<string, number>;
    columns: readonly TableColumn[];
    conditions: readonly FilterCondition[];
    firstPinnedEndColumnKey: string | undefined;
    lastStickyColumnKey: string | undefined;
    notesById: Map<number, Note>;
    searchColumns: readonly TableColumn[];
    stickyLeftByColumn: Record<string, number>;
    stickyRightByColumn: Record<string, number>;
  }) {
    const models = new Map<number, ReturnType<typeof buildNoteRowModel>>(),
      buildModel = function buildModel(noteId: number) {
        const note = notesById.get(noteId);

        if (!note) {
          return;
        }

        {
          const model = buildNoteRowModel({
            columnWidths,
            columns,
            firstPinnedEndColumnKey,
            lastStickyColumnKey,
            marks: marksForConditions(note, conditions, searchColumns),
            note,
            stickyLeftByColumn,
            stickyRightByColumn,
          });

          models.set(noteId, model);
          return model;
        }
      };

    return {
      get(noteId: number) {
        const cached = models.get(noteId);

        if (cached) {
          return cached;
        }

        return buildModel(noteId);
      },
    };
  };

const useNotesTable = function useNotesTable({
  allRows,
  columns,
  conditions,
  hasActiveFilters,
  indexRows,
  measureDeps = [],
  onFocusAnchor,
  onPanEnd,
  onSearchAll,
  resetKey,
  rows,
  searchColumns,
}: UseNotesTableOptions) {
  const cursor = useTableCursor({ indexRows, rows }),
    measureVersion = useDependencyVersion(measureDeps),
    [tableWidth, setTableWidth] = useState<number | undefined>(undefined),
    [vScrollVisible, setVScrollVisible] = useState<boolean>(false),
    focusRows = indexRows ?? rows,
    find = useTableFind({
      allRows,
      hasActiveFilters,
      onCloseFocus: (noteId) => {
        if (
          noteId != undefined &&
          focusRows.some((note) => note.id === noteId)
        ) {
          cursor.focusRowByNoteId(noteId);
        } else {
          onFocusAnchor?.();
        }
      },
      onRevealMatch: cursor.revealRow,
      onSearchAll,
      resetKey,
      rows,
      searchColumns,
    }),
    columnWidths = useMemo(() => {
      let value;
      if (vScrollVisible) {
        value = tableGutterWidth;
      } else {
        value = 0;
      }
      return tableColumnWidths(
        columns,
        Math.max(tableWidth ?? minTableWidth, minTableWidth),
        value,
      );
    }, [columns, tableWidth, vScrollVisible]),
    lastStickyColumnKey = useMemo(() => lastStickyKey(columns), [columns]),
    firstPinnedEndColumnKey = useMemo(
      () => firstPinnedEndKey(columns),
      [columns],
    );
  {
    const stickyLeftByColumn = useMemo(
        () => stickyOffsets(columns, columnWidths),
        [columnWidths, columns],
      ),
      stickyRightByColumn = useMemo(
        () => stickyRightOffsets(columns, columnWidths),
        [columnWidths, columns],
      ),
      totalColumnCount = columns.length + Number(vScrollVisible),
      columnPan = useColumnPan({
        measureDeps: [tableWidth, columnWidths, rows.length, vScrollVisible],
        onPanEnd,
        scrollRef: cursor.scrollRef,
      });

    // The data columns need the space the table can occupy, not the table's own
    // Rendered width: once the columns are wide, a fixed-layout table refuses to
    // Shrink below their total.
    useLayoutEffect(() => {
      const scroller = cursor.scrollRef.current;

      if (!scroller) {
        return;
      }

      {
        const measure = (): void => {
          const nextWidth = scroller.getBoundingClientRect().width;
          setTableWidth((current) => {
            if (current === nextWidth) {
              return current;
            }
            return nextWidth;
          });
        };

        measure();
        {
          const observer = new ResizeObserver(measure);
          observer.observe(scroller);
          return () => observer.disconnect();
        }
      }
      // `measureDeps` is the caller's list of values that remount the scroller.
    }, [cursor.scrollRef, measureVersion]);

    // The lazy model cache answers by note id, so it needs an id lookup. That
    // One pass is cheap next to a row model and survives a geometry change.
    {
      const notesById = useMemo(
        () =>
          new Map<number, Note>(
            rows.map((note): [number, Note] => [note.id, note]),
          ),
        [rows],
      );
      // Per-note row models are built on demand, when a row first paints, and then
      // Cached for the life of this list and geometry. Building all N up front was
      // O(N) on every filter or sort even though the virtualizer paints only the
      // Window; the cache keeps each model's identity stable across scroll, so a
      // Row that stays in the window does not re-render.
      {
        const rowModelsByNoteId = useMemo(
          () =>
            createRowModelLookup({
              columnWidths,
              columns,
              conditions,
              firstPinnedEndColumnKey,
              lastStickyColumnKey,
              notesById,
              searchColumns,
              stickyLeftByColumn,
              stickyRightByColumn,
            }),
          [
            columnWidths,
            columns,
            conditions,
            firstPinnedEndColumnKey,
            lastStickyColumnKey,
            notesById,
            searchColumns,
            stickyLeftByColumn,
            stickyRightByColumn,
          ],
        );

        let tableCellAttributes = function tableCellAttributes(
          column: TableColumn,
        ) {
          return stickyCellAttributes(column, cellClass(column), {
            firstPinnedEndColumnKey,
            lastStickyColumnKey,
            stickyLeftByColumn,
            stickyRightByColumn,
          });
        };

        return {
          columnPan,
          columnWidths,
          cursor,
          find,
          rowModelsByNoteId,
          setVScrollVisible,
          tableCellAttributes,
          tableWidth,
          totalColumnCount,
          vScrollVisible,
        };
      }
    }
  }
};

interface UseNotesTableOptions {
  allRows: readonly Note[];
  columns: readonly TableColumn[];
  conditions: readonly FilterCondition[];
  hasActiveFilters: boolean;
  indexRows?: readonly Note[];
  measureDeps?: readonly unknown[];
  onFocusAnchor?: () => void;
  onPanEnd?: () => void;
  onSearchAll?: () => void;
  resetKey?: unknown;
  rows: readonly Note[];
  searchColumns: readonly TableColumn[];
}

export default useNotesTable;
