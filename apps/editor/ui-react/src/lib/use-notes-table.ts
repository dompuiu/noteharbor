import {
  type Dispatch,
  type SetStateAction,
  useLayoutEffect,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import createRowModelLookup from "./row-model-lookup";
import tableCellsModule from "./table-cells";
import tableColumnsModule from "./table-columns";
import useColumnPan from "./use-column-pan";
import useDependencyVersion from "./use-dependency-version";
import useTableCursor from "./use-table-cursor";
import useTableFind from "./use-table-find";

const { cellClass, stickyCellAttributes } = tableCellsModule,
  {
    firstPinnedEndKey,
    lastStickyKey,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
  } = tableColumnsModule,
  minTableWidth = 1200,
  tableGutterWidth = 14,
  resolveGutterWidth = function resolveGutterWidth(
    isVScrollVisible: boolean,
  ): number {
    if (isVScrollVisible) {
      return tableGutterWidth;
    }
    return 0;
  },
  useNotesTable = function useNotesTable({
    allRows,
    columns,
    conditions,
    hasActiveFilters,
    indexRows,
    measureDeps: measureDependencies = [],
    onFocusAnchor,
    onPanEnd,
    onSearchAll,
    resetKey,
    rows,
    searchColumns,
  }: UseNotesTableOptions): {
    readonly columnPan: TableViewTypes.ColumnPan;
    readonly columnWidths: Readonly<Record<string, number>>;
    readonly cursor: TableViewTypes.TableCursor;
    readonly find: TableViewTypes.TableFindController;
    readonly rowModelsByNoteId: {
      readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
    };
    readonly setVScrollVisible: Dispatch<SetStateAction<boolean>>;
    readonly tableCellAttributes: (
      column: DomainTypes.TableColumn,
    ) => TableViewTypes.StickyCellAttributes;
    readonly tableWidth: number | undefined;
    readonly totalColumnCount: number;
    readonly vScrollVisible: boolean;
  } {
    const cursor = useTableCursor({ indexRows, rows }),
      measureVersion = useDependencyVersion(measureDependencies),
      [tableWidth, setTableWidth] = useState<number | undefined>(),
      [vScrollVisible, setVScrollVisible] = useState<boolean>(false),
      focusRows = indexRows ?? rows,
      find = useTableFind({
        allRows,
        hasActiveFilters,
        onCloseFocus: (noteId) => {
          if (
            noteId !== undefined &&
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
      lastStickyColumnKey = lastStickyKey(columns),
      firstPinnedEndColumnKey = firstPinnedEndKey(columns),
      columnWidths = tableColumnWidths(
        columns,
        Math.max(tableWidth ?? minTableWidth, minTableWidth),
        resolveGutterWidth(vScrollVisible),
      ),
      stickyLeftByColumn = stickyOffsets(columns, columnWidths),
      stickyRightByColumn = stickyRightOffsets(columns, columnWidths),
      totalColumnCount = columns.length + Number(vScrollVisible),
      // The lazy model cache answers by note id, so it needs an id lookup. That
      // One pass is cheap next to a row model and survives a geometry change.
      notesById = new Map<number, DomainTypes.Note>(
        rows.map(
          (note: DomainTypes.Note): readonly [number, DomainTypes.Note] => {
            const returnValue: readonly [number, DomainTypes.Note] = [
              note.id,
              note,
            ];
            return returnValue;
          },
        ),
      ),
      rowModelsByNoteId = createRowModelLookup({
        columnWidths,
        columns,
        conditions,
        firstPinnedEndColumnKey,
        lastStickyColumnKey,
        notesById,
        searchColumns,
        stickyLeftByColumn,
        stickyRightByColumn,
      });
    {
      const tableCellAttributes = function tableCellAttributes(
          column: DomainTypes.TableColumn,
        ): TableViewTypes.StickyCellAttributes {
          return stickyCellAttributes(column, cellClass(column), {
            firstPinnedEndColumnKey,
            lastStickyColumnKey,
            stickyLeftByColumn,
            stickyRightByColumn,
          });
        },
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
          return (): void => {};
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
            return (): void => {
              observer.disconnect();
            };
          }
        }
        // `measureDeps` is the caller's list of values that remount the scroller.
      }, [cursor.scrollRef, measureVersion]);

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
  };

interface UseNotesTableOptions {
  readonly allRows: readonly DomainTypes.Note[];
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly hasActiveFilters: boolean;
  readonly indexRows?: readonly DomainTypes.Note[];
  readonly measureDeps?: readonly unknown[];
  readonly onFocusAnchor?: () => void;
  readonly onPanEnd?: () => void;
  readonly onSearchAll?: () => void;
  readonly resetKey?: unknown;
  readonly rows: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

export default useNotesTable;
