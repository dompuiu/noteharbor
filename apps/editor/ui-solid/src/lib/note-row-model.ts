import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import tableCellsModule from "./table-cells";
import tableColumnsModule from "./table-columns";
import tagChipPlanModule from "./tag-chip-plan";

interface BuildRowInput {
  readonly cells?: Readonly<Map<string, TableViewTypes.StickyCellAttributes>>;
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly firstPinnedEndColumnKey?: string;
  readonly lastStickyColumnKey: string | undefined;
  readonly marks?: Readonly<Record<string, readonly string[]>>;
  readonly note: DomainTypes.Note;
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn?: Readonly<Record<string, number>>;
}

interface StickyCellOptions {
  readonly firstPinnedEndColumnKey: string | undefined;
  readonly lastStickyColumnKey: string | undefined;
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn: Readonly<Record<string, number>>;
}

const { cellClass, noteThumbnailPath, stickyCellAttributes } = tableCellsModule,
  { computeVisibleTagPlan } = tagChipPlanModule,
  TAG_CHIP_RESERVED_WIDTH = 24,
  catalogLabelFor = function catalogLabelFor(note: DomainTypes.Note): string {
    const catalog = (note.catalog_number ?? "").trim();
    if (catalog.length > 0) {
      return catalog;
    }
    return `note ${String(note.id)}`;
  },
  noteRowLabel = function noteRowLabel(note: DomainTypes.Note): string {
    const name = (note.denomination ?? "").trim();
    if (name.length > 0) {
      return name;
    }
    return catalogLabelFor(note);
  },
  tagColumnWidth = function tagColumnWidth(
    input: Readonly<BuildRowInput>,
  ): number {
    const width = input.columnWidths[tableColumnsModule.tagsColumnKey] ?? 0;
    return Math.max(0, width - TAG_CHIP_RESERVED_WIDTH);
  },
  rowPlanFor = function rowPlanFor(
    input: Readonly<BuildRowInput>,
  ): TableViewTypes.NoteRowModel["tagPlan"] {
    const column = input.columns.find((entry) => entry.isTags);
    if (!column) {
      return undefined;
    }
    return computeVisibleTagPlan(input.note.tags, tagColumnWidth(input));
  },
  cellsFor = function cellsFor(
    columns: readonly DomainTypes.TableColumn[],
    options: Readonly<StickyCellOptions>,
  ): Map<string, TableViewTypes.StickyCellAttributes> {
    const cells = new Map<string, TableViewTypes.StickyCellAttributes>();
    for (const column of columns) {
      cells.set(
        column.key,
        stickyCellAttributes(column, cellClass(column), options),
      );
    }
    return cells;
  },
  buildNoteRowModel = function buildNoteRowModel(
    input: Readonly<BuildRowInput>,
  ): TableViewTypes.NoteRowModel {
    const options: Readonly<StickyCellOptions> = {
      firstPinnedEndColumnKey: input.firstPinnedEndColumnKey,
      lastStickyColumnKey: input.lastStickyColumnKey,
      stickyLeftByColumn: input.stickyLeftByColumn,
      stickyRightByColumn: input.stickyRightByColumn ?? {},
    };
    return {
      cells: input.cells ?? cellsFor(input.columns, options),
      frontThumb: noteThumbnailPath(input.note),
      marks: input.marks ?? {},
      tagPlan: rowPlanFor(input),
    };
  },
  noteRowModelModule = {
    buildNoteRowModel,
    noteRowLabel,
  };

export default noteRowModelModule;
