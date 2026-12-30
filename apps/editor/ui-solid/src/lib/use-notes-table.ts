/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Table controller composes cursor, find, column pan and row models around one scroll element. */
import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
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

const createWidthObserver = function createWidthObserver(
    measure: () => void,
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
    const measure = function measure(): void {
        const nextWidth = element.getBoundingClientRect().width;
        setWidth((current) => {
          if (current === nextWidth) {
            return current;
          }
          return nextWidth;
        });
      },
      observer = createWidthObserver(measure);
    measure();
    if (!observer) {
      return undefined;
    }
    observer.observe(element);
    return (): void => {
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
        measure: (): string => {
          options.measureDeps?.();
          const widths = Object.entries(model().columnWidths)
            .map(([key, width]) => `${key}:${String(width)}`)
            .join("|");
          return [
            String(tableWidth()),
            widths,
            String(options.rows().length),
            String(vScrollVisible()),
          ].join(";");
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
