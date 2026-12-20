import type { Note, TableColumn } from "../types/domain";
import {
  cellClass,
  noteThumbnailPath,
  stickyCellAttributes,
} from "./tableCells";
import { tagsColumnKey } from "./tableColumns";
import { computeVisibleTagPlan } from "./tagChipPlan";

// A row's spoken identity. The denomination is the name a collector uses, but
// A note scraped without one is still a note: the catalog number or the id
// Keeps every control from reading "Select " or "Reorder " with nothing after
// It.
let TAGS_CELL_HORIZONTAL_PADDING = 24;

export const noteRowLabel = function noteRowLabel(note: Note): string {
    return (
      String(note.denomination ?? "").trim() ||
      String(note.catalog_number ?? "").trim() ||
      `note ${note.id}`
    );
  },
  // Everything a row needs that is derived from its note and the current table
  // Configuration: the thumbnail, the filter marks, the tags chip plan, and the
  // Class/offset of every cell. The table builds one model per note per change;
  // A row never recomputes these on an unrelated commit.
  buildNoteRowModel = function buildNoteRowModel({
    columnWidths,
    columns,
    firstPinnedEndColumnKey = null,
    lastStickyColumnKey,
    marks,
    note,
    stickyLeftByColumn,
    stickyRightByColumn = null,
  }: {
    columnWidths: Record<string, number>;
    columns: readonly TableColumn[];
    firstPinnedEndColumnKey?: string | null;
    lastStickyColumnKey: string | null;
    marks?: Record<string, string[]> | null;
    note: Note;
    stickyLeftByColumn: Record<string, number>;
    stickyRightByColumn?: Record<string, number> | null;
  }) {
    const cells = new Map<string, ReturnType<typeof stickyCellAttributes>>(),
      tagsWidth = columnWidths[tagsColumnKey] ?? 0,
      // Body cells carry 12px of horizontal padding on each side; the tags plan
      // Measures the content box those paddings leave.
      tagsAvailableWidth = Math.max(
        0,
        tagsWidth - TAGS_CELL_HORIZONTAL_PADDING,
      );
    // No observer of its own: the tags column width is part of the table's
    // Geometry, and the table watches that with one ResizeObserver on the
    // Scroller. A width change lands in `columnWidths`, which is why the model
    // Is rebuilt at that width and never at any other.

    for (const column of columns) {
      // Body and header cells read the same pinning path, so a pin's class and
      // Offset cannot disagree between the two.
      cells.set(
        column.key,
        stickyCellAttributes(column, cellClass(column), {
          firstPinnedEndColumnKey,
          lastStickyColumnKey,
          stickyLeftByColumn,
          stickyRightByColumn,
        }),
      );
    }

    {
      const tagsColumn = columns.find((column) => column.isTags);

      let tagPlanValue;
      if (tagsColumn) {
        tagPlanValue = computeVisibleTagPlan(note.tags, tagsAvailableWidth);
      } else {
        tagPlanValue = null;
      }
      return {
        cells,
        frontThumb: noteThumbnailPath(note),
        marks: marks ?? {},
        tagPlan: tagPlanValue,
      };
    }
  };
