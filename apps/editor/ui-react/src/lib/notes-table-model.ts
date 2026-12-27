import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import createRowModelLookup from "./row-model-lookup";
import tableCellsModule from "./table-cells";
import tableColumnsModule from "./table-columns";

interface NotesTableModelOptions {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notesById: Readonly<Map<number, DomainTypes.Note>>;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface NotesTableDimensions {
  readonly tableWidth: number | undefined;
  readonly isVScrollVisible: boolean;
}

interface StickyColumnLayout {
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly firstPinnedEndColumnKey: string | undefined;
  readonly lastStickyColumnKey: string | undefined;
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn: Readonly<Record<string, number>>;
}

interface RowModelLookup {
  readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
}

interface NotesTableModel {
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly rowModelsByNoteId: RowModelLookup;
  readonly tableCellAttributes: TableCellAttributes;
  readonly totalColumnCount: number;
}

type TableCellAttributes = (
  column: DomainTypes.TableColumn,
) => TableViewTypes.StickyCellAttributes;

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
  calculateColumnWidths = function calculateColumnWidths(
    columns: readonly DomainTypes.TableColumn[],
    tableWidth: number | undefined,
    isVScrollVisible: boolean,
  ): Readonly<Record<string, number>> {
    const totalWidth = Math.max(tableWidth ?? minTableWidth, minTableWidth);
    return tableColumnWidths(
      columns,
      totalWidth,
      resolveGutterWidth(isVScrollVisible),
    );
  },
  createStickyColumnLayout = function createStickyColumnLayout(
    options: NotesTableModelOptions,
    dimensions: NotesTableDimensions,
  ): StickyColumnLayout {
    const columnWidths = calculateColumnWidths(
      options.columns,
      dimensions.tableWidth,
      dimensions.isVScrollVisible,
    );
    return {
      columnWidths,
      firstPinnedEndColumnKey: firstPinnedEndKey(options.columns),
      lastStickyColumnKey: lastStickyKey(options.columns),
      stickyLeftByColumn: stickyOffsets(options.columns, columnWidths),
      stickyRightByColumn: stickyRightOffsets(options.columns, columnWidths),
    };
  },
  // The lazy model cache answers by note id; the caller keeps map lifetime.
  createRowModelLookupForTable = function createRowModelLookupForTable(
    options: NotesTableModelOptions,
    layout: StickyColumnLayout,
  ): RowModelLookup {
    return createRowModelLookup({
      columnWidths: layout.columnWidths,
      columns: options.columns,
      conditions: options.conditions,
      firstPinnedEndColumnKey: layout.firstPinnedEndColumnKey,
      lastStickyColumnKey: layout.lastStickyColumnKey,
      notesById: options.notesById,
      searchColumns: options.searchColumns,
      stickyLeftByColumn: layout.stickyLeftByColumn,
      stickyRightByColumn: layout.stickyRightByColumn,
    });
  },
  createTableCellAttributes = function createTableCellAttributes(
    layout: StickyColumnLayout,
  ): TableCellAttributes {
    return function tableCellAttributes(
      column: DomainTypes.TableColumn,
    ): TableViewTypes.StickyCellAttributes {
      return stickyCellAttributes(column, cellClass(column), {
        firstPinnedEndColumnKey: layout.firstPinnedEndColumnKey,
        lastStickyColumnKey: layout.lastStickyColumnKey,
        stickyLeftByColumn: layout.stickyLeftByColumn,
        stickyRightByColumn: layout.stickyRightByColumn,
      });
    };
  },
  createNotesTableModel = function createNotesTableModel(
    options: NotesTableModelOptions,
    dimensions: NotesTableDimensions,
  ): NotesTableModel {
    const layout = createStickyColumnLayout(options, dimensions);
    return {
      columnWidths: layout.columnWidths,
      rowModelsByNoteId: createRowModelLookupForTable(options, layout),
      tableCellAttributes: createTableCellAttributes(layout),
      totalColumnCount:
        options.columns.length + Number(dimensions.isVScrollVisible),
    };
  },
  notesTableModelModule = {
    createNotesTableModel,
  };

export default notesTableModelModule;
