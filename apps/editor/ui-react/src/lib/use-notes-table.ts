import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useLayoutEffect,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import type { VirtualItem } from "@tanstack/react-virtual";
import createRowModelLookup from "./row-model-lookup";
import tableCellsModule from "./table-cells";
import tableColumnsModule from "./table-columns";
import useColumnPan from "./use-column-pan";
import useDependencyVersion from "./use-dependency-version";
import useTableCursor from "./use-table-cursor";
import useTableFind from "./use-table-find";
import type useVirtualizer from "./use-virtualizer";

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
    columnPan: {
      columnPanAvailable: boolean;
      handleColumnPanClickCapture: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      handleColumnPanMouseDown: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      handleColumnPanPointerDown: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      handleColumnPanPointerEnd: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      handleColumnPanPointerMove: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      panColumnsBy: (delta: number) => boolean;
      panColumnsToEdge: (isForward: boolean) => boolean;
      resetColumnScroll: () => void;
      scrollHandlers: {
        onClickCapture: (
          event: LockedReactMouseEvent<LockedHTMLDivElement>,
        ) => void;
        onLostPointerCapture: (
          event?: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        onMouseDown: (
          event: LockedReactMouseEvent<LockedHTMLDivElement>,
        ) => void;
        onPointerCancel: (
          event?: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        onPointerDown: (
          event: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        onPointerMove: (
          event: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
        onPointerUp: (
          event?: LockedReactPointerEvent<LockedHTMLDivElement>,
        ) => void;
      };
      syncColumnScroll: (scroller: LockedHTMLDivElement | undefined) => boolean;
    };
    columnWidths: Record<string, number>;
    cursor: {
      activeNoteId: number | undefined;
      bottomSpacerHeight: number;
      cancelPendingFocus: () => void;
      clearRowCursor: () => void;
      ensureRowVisible: (element: LockedHTMLElement) => void;
      focusFirstRow: () => void;
      focusLastRow: () => void;
      focusRowByNoteId: (
        noteId: number | undefined,
        options?: {
          readonly after?: () => void;
          readonly pinToTop?: boolean;
          readonly selector?: string;
        },
      ) => void;
      focusedRowIdRef: RefObject<number | undefined>;
      lastActiveNoteIdRef: RefObject<number | undefined>;
      markActiveNote: (noteId: number) => void;
      moveRowFocus: (
        offset: number,
        {
          onAfterFocus,
          onBeforeFirst,
        }?: {
          readonly onAfterFocus?: (noteId: number) => void;
          readonly onBeforeFirst?: () => void;
        },
      ) => number | undefined;
      pageRows: (
        direction: number,
        { onAfterFocus }?: { readonly onAfterFocus?: (noteId: number) => void },
      ) => number | undefined;
      pinRowToTop: (element: LockedHTMLElement) => void;
      registerRowElement: (
        noteId: number,
        element: LockedHTMLElement | null | undefined,
      ) => void;
      requestFocus: (
        noteId: number | undefined,
        {
          after,
          pinToTop,
          selector,
        }?: {
          readonly after?: () => void;
          readonly pinToTop?: boolean;
          readonly selector?: string;
        },
      ) => void;
      revealRow: (noteId: number) => void;
      rowElementMapRef: RefObject<Map<number, LockedHTMLElement>>;
      rowVirtualizer: ReturnType<
        typeof useVirtualizer<HTMLDivElement, HTMLTableRowElement>
      >;
      scrollRef: RefObject<HTMLDivElement | null>;
      setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
      topSpacerHeight: number;
      virtualRows: VirtualItem[];
    };
    find: {
      barProps: {
        canSearchAll: boolean;
        currentIndex: number;
        filtersActive: boolean;
        inputRef: RefObject<HTMLInputElement | null>;
        matchCount: number;
        onClose: () => void;
        onQueryChange: Dispatch<SetStateAction<string>>;
        onSearchAll: () => void;
        onStep: (direction: number) => void;
        pending: boolean;
        query: string;
      };
      canSearchAll: boolean;
      close: () => void;
      currentIndex: number;
      currentMatchId: number | undefined;
      handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
      inputRef: RefObject<HTMLInputElement | null>;
      isOpen: boolean;
      marksByNoteId: Map<number, Record<string, readonly string[]>>;
      matches: readonly DomainTypes.Note[];
      open: () => void;
      pending: boolean;
      query: string;
      queryActive: boolean;
      searchAll: () => void;
      setQuery: Dispatch<SetStateAction<string>>;
      status: string;
      step: (direction: number) => void;
    };
    rowModelsByNoteId: {
      get: (noteId: number) =>
        | {
            cells: Map<string, TableViewTypes.StickyCellAttributes>;
            frontThumb: string | undefined;
            marks: Readonly<Record<string, readonly string[]>>;
            tagPlan:
              | {
                  visibleTags: readonly DomainTypes.Tag[];
                  hiddenTags: readonly DomainTypes.Tag[];
                }
              | undefined;
          }
        | undefined;
    };
    setVScrollVisible: Dispatch<SetStateAction<boolean>>;
    tableCellAttributes: (
      column: DomainTypes.TableColumn,
    ) => TableViewTypes.StickyCellAttributes;
    tableWidth: number | undefined;
    totalColumnCount: number;
    vScrollVisible: boolean;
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
        rows.map(function toNoteEntry(
          note: DomainTypes.Note,
        ): readonly [number, DomainTypes.Note] {
          return [note.id, note];
        }),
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
