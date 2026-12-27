import {
  type Dispatch,
  type SetStateAction,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import domTypeGuards from "./dom-guards";
import notesTableModelModule from "./notes-table-model";
import useColumnPan from "./use-column-pan";
import useDependencyVersion from "./use-dependency-version";
import useTableCursor from "./use-table-cursor";
import useTableFind from "./use-table-find";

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

interface NotesTableResult {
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
}

interface NotesTableCore {
  readonly cursor: TableViewTypes.TableCursor;
  readonly measureVersion: number;
  readonly setTableWidth: Dispatch<SetStateAction<number | undefined>>;
  readonly setVScrollVisible: Dispatch<SetStateAction<boolean>>;
  readonly tableWidth: number | undefined;
  readonly vScrollVisible: boolean;
}

interface NotesTableModel {
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly totalColumnCount: number;
}

interface NotesTableResultInput {
  readonly columnPan: TableViewTypes.ColumnPan;
  readonly core: NotesTableCore;
  readonly find: TableViewTypes.TableFindController;
  readonly model: NotesTableModel;
}

const { createNotesTableModel } = notesTableModelModule,
  createTableCloseFocusHandler = function createTableCloseFocusHandler(
    focusRows: readonly DomainTypes.Note[],
    cursor: TableViewTypes.TableCursor,
    onFocusAnchor: (() => void) | undefined,
  ): (noteId: number | undefined) => void {
    return function handleCloseFocus(noteId: number | undefined): void {
      if (
        noteId !== undefined &&
        focusRows.some((note) => note.id === noteId)
      ) {
        cursor.focusRowByNoteId(noteId);
        return;
      }
      onFocusAnchor?.();
    };
  },
  useNotesById = function useNotesById(
    rows: readonly DomainTypes.Note[],
  ): Readonly<Map<number, DomainTypes.Note>> {
    return useMemo(() => new Map(rows.map((note) => [note.id, note])), [rows]);
  },
  // eslint-disable-next-line max-lines-per-function -- explicit memo keeps data/layout deps visible
  useNotesTableModel = function useNotesTableModel(
    options: UseNotesTableOptions,
    core: NotesTableCore,
  ): NotesTableModel {
    const { columns, conditions, rows, searchColumns } = options,
      { tableWidth, vScrollVisible } = core,
      notesById = useNotesById(rows);
    // oxlint-disable-next-line arrow-body-style, unicorn-js/consistent-arrow-return-style -- explicit memo keeps row-model cache tied to data identity
    return useMemo(() => {
      return createNotesTableModel(
        { columns, conditions, notesById, searchColumns },
        { isVScrollVisible: vScrollVisible, tableWidth },
      );
    }, [
      columns,
      conditions,
      notesById,
      searchColumns,
      tableWidth,
      vScrollVisible,
    ]);
  },
  createTableFindOptions = function createTableFindOptions(
    options: UseNotesTableOptions,
    cursor: TableViewTypes.TableCursor,
  ): Parameters<typeof useTableFind>[0] {
    return {
      allRows: options.allRows,
      hasActiveFilters: options.hasActiveFilters,
      onCloseFocus: createTableCloseFocusHandler(
        options.indexRows ?? options.rows,
        cursor,
        options.onFocusAnchor,
      ),
      onRevealMatch: cursor.revealRow,
      onSearchAll: options.onSearchAll,
      resetKey: options.resetKey,
      rows: options.rows,
      searchColumns: options.searchColumns,
    };
  },
  useNotesTableCore = function useNotesTableCore(
    options: UseNotesTableOptions,
  ): NotesTableCore {
    const cursor = useTableCursor({
        indexRows: options.indexRows,
        rows: options.rows,
      }),
      measureVersion = useDependencyVersion(options.measureDeps ?? []),
      [tableWidth, setTableWidth] = useState<number | undefined>(),
      [vScrollVisible, setVScrollVisible] = useState<boolean>(false);
    return {
      cursor,
      measureVersion,
      setTableWidth,
      setVScrollVisible,
      tableWidth,
      vScrollVisible,
    };
  },
  useTableFindForNotes = function useTableFindForNotes(
    options: UseNotesTableOptions,
    core: NotesTableCore,
  ): TableViewTypes.TableFindController {
    return useTableFind(createTableFindOptions(options, core.cursor));
  },
  useTableColumnPanForNotes = function useTableColumnPanForNotes(
    options: UseNotesTableOptions,
    core: NotesTableCore,
    model: NotesTableModel,
  ): TableViewTypes.ColumnPan {
    const widthSignature = Object.entries(model.columnWidths)
      .map(([key, width]: readonly [string, number]) => `${key}:${width}`)
      .join("|");
    return useColumnPan({
      measureDeps: [
        core.tableWidth,
        widthSignature,
        options.rows.length,
        core.vScrollVisible,
      ],
      onPanEnd: options.onPanEnd,
      scrollRef: core.cursor.scrollRef,
    });
  },
  measureTableWidth = function measureTableWidth(
    scroller: LockedHTMLDivElement,
    setTableWidth: Dispatch<SetStateAction<number | undefined>>,
  ): void {
    const nextWidth = scroller.getBoundingClientRect().width;
    setTableWidth((current) => {
      if (current === nextWidth) {
        return current;
      }
      return nextWidth;
    });
  },
  observeTableWidth = function observeTableWidth(
    scroller: LockedHTMLDivElement,
    setTableWidth: Dispatch<SetStateAction<number | undefined>>,
  ): () => void {
    const measure = (): void => {
        measureTableWidth(scroller, setTableWidth);
      },
      observer = new ResizeObserver(measure);
    measure();
    observer.observe(domTypeGuards.requireElement(scroller));
    return (): void => {
      observer.disconnect();
    };
  },
  // The data columns need the space the table can occupy, not the table's own
  // Rendered width: once the columns are wide, a fixed-layout table refuses to
  // Shrink below their total.
  useNotesTableWidthEffect = function useNotesTableWidthEffect(
    core: NotesTableCore,
  ): void {
    const { cursor, measureVersion, setTableWidth } = core,
      { scrollRef } = cursor;
    useLayoutEffect(() => {
      const scroller = scrollRef.current;
      if (!scroller) {
        return (): void => undefined;
      }
      return observeTableWidth(scroller, setTableWidth);
    }, [scrollRef, measureVersion, setTableWidth]);
  },
  buildNotesTableResult = function buildNotesTableResult(
    input: NotesTableResultInput,
  ): NotesTableResult {
    const { columnPan, core, find, model } = input;
    return {
      columnPan,
      columnWidths: model.columnWidths,
      cursor: core.cursor,
      find,
      rowModelsByNoteId: model.rowModelsByNoteId,
      setVScrollVisible: core.setVScrollVisible,
      tableCellAttributes: model.tableCellAttributes,
      tableWidth: core.tableWidth,
      totalColumnCount: model.totalColumnCount,
      vScrollVisible: core.vScrollVisible,
    };
  },
  useNotesTable = function useNotesTable(
    options: UseNotesTableOptions,
  ): NotesTableResult {
    const core = useNotesTableCore(options),
      find = useTableFindForNotes(options, core),
      model = useNotesTableModel(options, core),
      columnPan = useTableColumnPanForNotes(options, core, model);
    useNotesTableWidthEffect(core);
    return buildNotesTableResult({ columnPan, core, find, model });
  };

export default useNotesTable;
