import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import tableCellsModule from "./table-cells";
import tableColumnsModule from "./table-columns";
import tagChipPlanModule from "./tag-chip-plan";

// A row's spoken identity. The denomination is the name a collector uses, but
// A note scraped without one is still a note: the catalog number or the id
// Keeps every control from reading "Select " or "Reorder " with nothing after
// It.
interface BuildNoteRowModelInput {
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly firstPinnedEndColumnKey?: string;
  readonly lastStickyColumnKey: string | undefined;
  readonly marks?: Readonly<Record<string, readonly string[]>>;
  readonly note: DomainTypes.Note;
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn?: Readonly<Record<string, number>>;
}

interface NoteRowTagPlan {
  readonly hiddenTags: readonly DomainTypes.Tag[];
  readonly visibleTags: readonly DomainTypes.Tag[];
}

interface NoteRowModel {
  readonly cells: Map<string, TableViewTypes.StickyCellAttributes>;
  readonly frontThumb: string | undefined;
  readonly marks: Readonly<Record<string, readonly string[]>>;
  readonly tagPlan: NoteRowTagPlan | undefined;
}

const { cellClass, noteThumbnailPath, stickyCellAttributes } = tableCellsModule,
  { computeVisibleTagPlan } = tagChipPlanModule,
  { tagsColumnKey } = tableColumnsModule,
  TAGS_CELL_HORIZONTAL_PADDING = 24,
  noteRowLabel = function noteRowLabel(note: DomainTypes.Note): string {
    return (
      (note.denomination ?? "").trim() ||
      (note.catalog_number ?? "").trim() ||
      `note ${note.id}`
    );
  },
  // Body cells carry 12px of horizontal padding on each side; the tags plan
  // Measures the content box those paddings leave.
  buildRowTagPlan = function buildRowTagPlan(
    input: BuildNoteRowModelInput,
  ): NoteRowTagPlan | undefined {
    const tagsColumn = input.columns.find((column) => column.isTags);
    if (!tagsColumn) {
      return undefined;
    }
    {
      const tagsWidth = input.columnWidths[tagsColumnKey] ?? 0,
        tagsAvailableWidth = Math.max(
          0,
          tagsWidth - TAGS_CELL_HORIZONTAL_PADDING,
        ),
        tagPlan = computeVisibleTagPlan(input.note.tags, tagsAvailableWidth);
      return tagPlan;
    }
  },
  // No observer of its own: the tags column width is part of the table's
  // Geometry, and the table watches that with one ResizeObserver on the
  // Scroller. A width change lands in `columnWidths`, which is why the model
  // Is rebuilt at that width and never at any other.
  buildRowCells = function buildRowCells(
    input: BuildNoteRowModelInput,
  ): Map<string, TableViewTypes.StickyCellAttributes> {
    const cells = new Map<string, TableViewTypes.StickyCellAttributes>();

    for (const column of input.columns) {
      // Body and header cells read the same pinning path, so a pin's class and
      // Offset cannot disagree between the two.
      cells.set(
        column.key,
        stickyCellAttributes(column, cellClass(column), {
          firstPinnedEndColumnKey: input.firstPinnedEndColumnKey,
          lastStickyColumnKey: input.lastStickyColumnKey,
          stickyLeftByColumn: input.stickyLeftByColumn,
          stickyRightByColumn: input.stickyRightByColumn,
        }),
      );
    }
    return cells;
  },
  // Everything a row needs that is derived from its note and the current table
  // Configuration: the thumbnail, the filter marks, the tags chip plan, and the
  // Class/offset of every cell. The table builds one model per note per change;
  // A row never recomputes these on an unrelated commit.
  buildNoteRowModel = function buildNoteRowModel(
    input: BuildNoteRowModelInput,
  ): NoteRowModel {
    return {
      cells: buildRowCells(input),
      frontThumb: noteThumbnailPath(input.note),
      marks: input.marks ?? {},
      tagPlan: buildRowTagPlan(input),
    };
  },
  noteRowModelModule = {
    buildNoteRowModel,
    noteRowLabel,
  };

export default noteRowModelModule;
