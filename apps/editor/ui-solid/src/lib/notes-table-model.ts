import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import noteRowModelModule from "./note-row-model";
import noteViewModule from "./note-view";
import tableCellsModule from "./table-cells";
import tableColumnsModule from "./table-columns";

interface NotesModelOptions {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notesById: Readonly<Map<number, DomainTypes.Note>>;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface NotesModelDimensions {
  readonly isVScrollVisible: boolean;
  readonly tableWidth: number | undefined;
}

interface NotesModel {
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
    readonly retain: (noteIds: readonly number[]) => void;
  };
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly totalColumnCount: number;
}

interface StickyOptions {
  readonly firstPinnedEndColumnKey: string | undefined;
  readonly lastStickyColumnKey: string | undefined;
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn: Readonly<Record<string, number>>;
}

interface TableGeometry {
  readonly cells: Readonly<Map<string, TableViewTypes.StickyCellAttributes>>;
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly stickyOptions: Readonly<StickyOptions>;
}

interface RowCache {
  readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  readonly retain: (noteIds: readonly number[]) => void;
  readonly set: (noteId: number, row: TableViewTypes.NoteRowModel) => void;
}

interface RowSource {
  readonly buildRow: (note: DomainTypes.Note) => TableViewTypes.NoteRowModel;
  readonly cache: RowCache;
  readonly notesById: Readonly<Map<number, DomainTypes.Note>>;
}

type RowModelsByNoteId = NotesModel["rowModelsByNoteId"];

// Pins the virtual window and keeps a bounded scroll-back margin so deep
// Scrolling drops old row models instead of retaining every visited note.
class RowModelCache implements RowCache {
  // oxlint-disable-next-line eslint/no-magic-numbers -- Bounded cache capacity for the virtual window plus a scroll-back margin.
  public static readonly maxEntries = 128;

  private readonly pinned = new Set<number>();

  private readonly rows = new Map<number, TableViewTypes.NoteRowModel>();

  private trim(protectedNoteId?: number): void {
    for (const noteId of this.rows.keys()) {
      if (this.rows.size <= RowModelCache.maxEntries) {
        return;
      }
      if (noteId !== protectedNoteId && !this.pinned.has(noteId)) {
        this.rows.delete(noteId);
      }
    }
  }

  public get(noteId: number): TableViewTypes.NoteRowModel | undefined {
    return this.rows.get(noteId);
  }

  public retain(noteIds: readonly number[]): void {
    this.pinned.clear();
    for (const noteId of noteIds) {
      this.pinned.add(noteId);
    }
    this.trim();
  }

  public set(noteId: number, row: TableViewTypes.NoteRowModel): void {
    this.rows.set(noteId, row);
    this.trim(noteId);
  }
}

const { buildNoteRowModel } = noteRowModelModule,
  { marksForNote } = noteViewModule,
  { cellClass, stickyCellAttributes } = tableCellsModule,
  DEFAULT_TABLE_WIDTH = 1200,
  SCROLLBAR_GUTTER = 14,
  scrollbarGutter = function scrollbarGutter(
    isVScrollVisible: boolean,
  ): number {
    if (isVScrollVisible) {
      return SCROLLBAR_GUTTER;
    }
    return 0;
  },
  stickyOptionsFor = function stickyOptionsFor(
    columns: readonly DomainTypes.TableColumn[],
    columnWidths: Readonly<Record<string, number>>,
  ): Readonly<StickyOptions> {
    return {
      firstPinnedEndColumnKey: tableColumnsModule.firstPinnedEndKey(columns),
      lastStickyColumnKey: tableColumnsModule.lastStickyKey(columns),
      stickyLeftByColumn: tableColumnsModule.stickyOffsets(
        columns,
        columnWidths,
      ),
      stickyRightByColumn: tableColumnsModule.stickyRightOffsets(
        columns,
        columnWidths,
      ),
    };
  },
  cellsForGeometry = function cellsForGeometry(
    columns: readonly DomainTypes.TableColumn[],
    stickyOptions: Readonly<StickyOptions>,
  ): Map<string, TableViewTypes.StickyCellAttributes> {
    const cells = new Map<string, TableViewTypes.StickyCellAttributes>();
    for (const column of columns) {
      cells.set(
        column.key,
        stickyCellAttributes(column, cellClass(column), stickyOptions),
      );
    }
    return cells;
  },
  geometryFor = function geometryFor(
    columns: readonly DomainTypes.TableColumn[],
    dimensions: Readonly<NotesModelDimensions>,
  ): TableGeometry {
    const width = Math.max(
        dimensions.tableWidth ?? DEFAULT_TABLE_WIDTH,
        DEFAULT_TABLE_WIDTH,
      ),
      columnWidths = tableColumnsModule.tableColumnWidths(
        columns,
        width,
        scrollbarGutter(dimensions.isVScrollVisible),
      ),
      stickyOptions = stickyOptionsFor(columns, columnWidths);
    return {
      cells: cellsForGeometry(columns, stickyOptions),
      columnWidths,
      stickyOptions,
    };
  },
  buildRowModel = function buildRowModel(
    options: Readonly<NotesModelOptions>,
    geometry: Readonly<TableGeometry>,
    note: DomainTypes.Note,
  ): TableViewTypes.NoteRowModel {
    return buildNoteRowModel({
      ...geometry.stickyOptions,
      cells: geometry.cells,
      columnWidths: geometry.columnWidths,
      columns: options.columns,
      marks: marksForNote(note, options.conditions, {
        searchColumns: options.searchColumns,
      }),
      note,
    });
  },
  cachedRowFor = function cachedRowFor(
    noteId: number,
    source: Readonly<RowSource>,
  ): TableViewTypes.NoteRowModel | undefined {
    let row = source.cache.get(noteId);
    if (row === undefined) {
      const note = source.notesById.get(noteId);
      if (note === undefined) {
        return undefined;
      }
      row = source.buildRow(note);
      source.cache.set(noteId, row);
    }
    return row;
  },
  rowSourceFor = function rowSourceFor(
    options: Readonly<NotesModelOptions>,
    geometry: Readonly<TableGeometry>,
    cache: RowCache,
  ): Readonly<RowSource> {
    return {
      buildRow: (note) => buildRowModel(options, geometry, note),
      cache,
      notesById: options.notesById,
    };
  },
  rowModelsFor = function rowModelsFor(
    options: Readonly<NotesModelOptions>,
    geometry: Readonly<TableGeometry>,
  ): RowModelsByNoteId {
    const cache = new RowModelCache(),
      source = rowSourceFor(options, geometry, cache);
    return {
      get: function get(
        noteId: number,
      ): TableViewTypes.NoteRowModel | undefined {
        return cachedRowFor(noteId, source);
      },
      retain: function retain(noteIds: readonly number[]): void {
        cache.retain(noteIds);
      },
    };
  },
  cellAttributesFor = function cellAttributesFor(
    column: DomainTypes.TableColumn,
    geometry: Readonly<TableGeometry>,
  ): TableViewTypes.StickyCellAttributes {
    return stickyCellAttributes(
      column,
      cellClass(column),
      geometry.stickyOptions,
    );
  },
  createNotesTableModel = function createNotesTableModel(
    options: Readonly<NotesModelOptions>,
    dimensions: Readonly<NotesModelDimensions>,
  ): NotesModel {
    const geometry = geometryFor(options.columns, dimensions),
      rowModelsByNoteId = rowModelsFor(options, geometry);
    return {
      columnWidths: geometry.columnWidths,
      rowModelsByNoteId,
      tableCellAttributes: (column) => cellAttributesFor(column, geometry),
      totalColumnCount:
        options.columns.length + Number(dimensions.isVScrollVisible),
    };
  },
  notesTableModelModule = {
    createNotesTableModel,
    rowModelCacheLimit: RowModelCache.maxEntries,
  };

export default notesTableModelModule;
