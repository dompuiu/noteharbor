/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Table controller composes cursor, find, column pan and row models around one scroll element. */
import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
  untrack,
} from "solid-js";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import domTypeGuards from "./dom-guards";
import notesTableModelModule from "./notes-table-model";
import useColumnPan from "./use-column-pan";
import useTableCursor from "./use-table-cursor";
import useTableFind from "./use-table-find";

interface UseNotesTableOptions {
  readonly allRows: Accessor<readonly DomainTypes.Note[]>;
  readonly columns: Accessor<readonly DomainTypes.TableColumn[]>;
  readonly conditions: Accessor<readonly DomainTypes.FilterCondition[]>;
  readonly hasActiveFilters: Accessor<boolean>;
  readonly indexRows?: Accessor<readonly DomainTypes.Note[]>;
  readonly measureDeps?: Accessor<readonly unknown[]>;
  readonly onFocusAnchor?: () => void;
  readonly onPanEnd?: () => void;
  readonly onSearchAll?: () => void;
  readonly resetKey?: Accessor<unknown>;
  readonly rows: Accessor<readonly DomainTypes.Note[]>;
  readonly searchColumns: Accessor<readonly DomainTypes.TableColumn[]>;
}

interface NotesTableController {
  readonly columnPan: TableViewTypes.ColumnPan;
  readonly columnWidths: Accessor<Readonly<Record<string, number>>>;
  readonly cursor: TableViewTypes.TableCursor;
  readonly find: TableViewTypes.TableFindController;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly setVScrollVisible: (isVisible: boolean) => void;
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly tableWidth: Accessor<number | undefined>;
  readonly totalColumnCount: Accessor<number>;
  readonly vScrollVisible: Accessor<boolean>;
}

const DEFAULT_TABLE_WIDTH = 1200,
  createWidthObserver = function createWidthObserver(
    measure: (entries: readonly ResizeObserverEntry[]) => void,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    return new ResizeObserver(measure);
  },
  watchTableWidth = function watchTableWidth(
    element: Element,
    setWidth: (
      updater: (current: number | undefined) => number | undefined,
    ) => void,
  ): (() => void) | undefined {
    const pending = {
        timer: undefined as ReturnType<typeof setTimeout> | undefined,
      },
      measure = function measure(): void {
        const shell = element.closest(".table-shell");
        let nextWidth = element.getBoundingClientRect().width;
        if (shell instanceof HTMLElement) {
          nextWidth = shell.clientWidth;
        }
        setWidth((current) => {
          if (current === nextWidth) {
            return current;
          }
          return nextWidth;
        });
      },
      runMeasure = function runMeasure(): void {
        pending.timer = undefined;
        measure();
      },
      // Defer observer measurements to the next task before table rows render.
      handleObserve = function handleObserve(
        entries: readonly ResizeObserverEntry[],
      ): void {
        if (entries.length === 0) {
          measure();
          return;
        }
        if (pending.timer !== undefined) {
          clearTimeout(pending.timer);
        }
        pending.timer = setTimeout(runMeasure, 0);
      },
      observer = createWidthObserver(handleObserve);
    if (!observer) {
      measure();
      return undefined;
    }
    observer.observe(element);
    return (): void => {
      if (pending.timer !== undefined) {
        clearTimeout(pending.timer);
      }
      observer.disconnect();
    };
  },
  { createNotesTableModel } = notesTableModelModule,
  useNotesTable = function useNotesTable(
    options: Readonly<UseNotesTableOptions>,
  ): NotesTableController {
    const cursor = useTableCursor({
        indexRows: options.indexRows,
        rows: options.rows,
      }),
      [tableWidth, setTableWidth] = createSignal<number | undefined>(),
      setTableWidthValue = function setTableWidthValue(
        updater: (current: number | undefined) => number | undefined,
      ): void {
        setTableWidth(updater);
      },
      [vScrollVisible, setVScrollVisibleSignal] = createSignal(false),
      notesById = createMemo(
        () => new Map(options.rows().map((note) => [note.id, note])),
      ),
      model = createMemo(() => {
        const nextModel = createNotesTableModel(
          {
            columns: options.columns(),
            conditions: options.conditions(),
            notesById: notesById(),
            searchColumns: options.searchColumns(),
          },
          { isVScrollVisible: vScrollVisible(), tableWidth: tableWidth() },
        );
        return nextModel;
      }),
      find = useTableFind(() => {
        const optionsForFind = {
          allRows: options.allRows(),
          hasActiveFilters: options.hasActiveFilters(),
          onCloseFocus: function onCloseFocus(
            noteId: number | undefined,
          ): void {
            let focusRows = options.rows();
            if (options.indexRows) {
              focusRows = options.indexRows();
            }
            if (
              noteId !== undefined &&
              focusRows.some((note) => note.id === noteId)
            ) {
              cursor.focusRowByNoteId(noteId);
              return;
            }
            options.onFocusAnchor?.();
          },
          onRevealMatch: cursor.revealRow,
          onSearchAll: options.onSearchAll,
          resetKey: options.resetKey?.(),
          rows: options.rows(),
          searchColumns: options.searchColumns(),
        };
        return optionsForFind;
      }),
      columnPan = useColumnPan({
        canMeasure: (): boolean => tableWidth() !== undefined,
        measure: (): Readonly<Record<string, number>> => model().columnWidths,
        measureOverflowLimit: function measureOverflowLimit():
          | number
          | undefined {
          return untrack((): number | undefined => {
            const width = tableWidth();
            if (width === undefined) {
              return undefined;
            }
            return Math.max(0, Math.max(width, DEFAULT_TABLE_WIDTH) - width);
          });
        },
        onPanEnd: options.onPanEnd,
        scrollRef: cursor.scrollRef,
      });

    // Retention runs after render; previous pinned rows stay stable until this effect updates.
    createEffect(
      () => {
        const rows = options.rows();
        return {
          model: model(),
          visibleNoteIds: cursor
            .virtualRows()
            .map((virtualRow) => rows.at(virtualRow.index)?.id)
            .filter((noteId): noteId is number => noteId !== undefined),
        };
      },
      (retained) => {
        retained.model.rowModelsByNoteId.retain(retained.visibleNoteIds);
      },
    );

    createEffect(
      () => {
        options.measureDeps?.();
        return cursor.scrollRef.current;
      },
      (scroller) => {
        if (scroller === null) {
          return (): void => undefined;
        }
        return watchTableWidth(
          domTypeGuards.requireElement(scroller),
          setTableWidthValue,
        );
      },
    );

    return {
      columnPan,
      columnWidths: () => model().columnWidths,
      cursor,
      find,
      rowModelsByNoteId: {
        get: function get(
          noteId: number,
        ): TableViewTypes.NoteRowModel | undefined {
          return model().rowModelsByNoteId.get(noteId);
        },
      },
      setVScrollVisible: function setVScrollVisible(isVisible: boolean): void {
        setVScrollVisibleSignal(isVisible);
      },
      tableCellAttributes: (column) => model().tableCellAttributes(column),
      tableWidth,
      totalColumnCount: () => model().totalColumnCount,
      vScrollVisible,
    };
  };

export default useNotesTable;
