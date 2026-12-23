import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import TagsCell from "./tags-cell";
import noteRowHelpersModule from "./note-row-helpers";
import tableCellsModule from "../lib/table-cells";
import tableColumnsModule from "../lib/table-columns";
import textValue from "../lib/text";

interface NoteRowDataCellProperties {
  readonly column: DomainTypes.TableColumn;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly rowMarks: Readonly<Record<string, readonly string[]>>;
}

const { resolveCellAttributes, resolvePlainDataContent } = noteRowHelpersModule,
  { highlightTerms } = tableCellsModule,
  { gradeTier, noteField } = tableColumnsModule,
  resolveGradeContent = function resolveGradeContent(
    gradeValue: string,
    marks: readonly string[] | undefined,
  ): ReactNode {
    if (gradeValue.length === 0) {
      return <span className="muted">-</span>;
    }

    return (
      <span className={`table-grade table-grade--${gradeTier(gradeValue)}`}>
        {highlightTerms(gradeValue, marks)}
      </span>
    );
  },
  resolveDenominationContent = function resolveDenominationContent(
    note: DomainTypes.Note,
    marks: readonly string[] | undefined,
  ): ReactNode {
    if (textValue(note.denomination).trim().length === 0) {
      return <span className="muted">-</span>;
    }

    if (note.url !== undefined && note.url.length > 0) {
      return (
        <a
          draggable={false}
          href={note.url}
          onClick={(event: LockedReactMouseEvent<LockedHTMLAnchorElement>) => {
            event.stopPropagation();
          }}
          rel="noreferrer"
          target="_blank"
        >
          {highlightTerms(note.denomination, marks)}
        </a>
      );
    }

    return highlightTerms(note.denomination, marks);
  },
  NoteRowDataCell = function NoteRowDataCell({
    column,
    handlers,
    model,
    note,
    rowMarks,
  }: NoteRowDataCellProperties): JSX.Element {
    const cell = resolveCellAttributes(model, column),
      value = noteField(note, column.key);

    if (column.isTags) {
      return (
        <td className={cell.elementClass} style={cell.style}>
          <TagsCell
            onApplyFilter={handlers.onApplyTagFilter}
            tagPlan={model.tagPlan}
            tags={note.tags}
          />
        </td>
      );
    }

    if (column.key === "grade") {
      // Grade is the first attribute a collector compares across a row, and
      // The one the catalogue is bought and sold on. It reads as a value, not
      // As more body text: tabular figures so columns of grades line up, and
      // A tint that separates the uncirculated band from the rest.
      return (
        <td
          className={cell.elementClass}
          style={cell.style}
          title={(note.grade ?? "").trim() || undefined}
        >
          {resolveGradeContent((note.grade ?? "").trim(), rowMarks.grade)}
        </td>
      );
    }

    if (column.key === "denomination") {
      // The denomination is the note's source link: collectors expect it to
      // Open the page the note came from, not the slideshow. The row itself
      // And the row menu's Open item still reach the Note slideshow. A note
      // Without a source URL renders as plain text.
      return (
        <td
          className={cell.elementClass}
          style={cell.style}
          title={textValue(note.denomination).trim() || undefined}
        >
          {resolveDenominationContent(note, rowMarks.denomination)}
        </td>
      );
    }

    // The cell clips to one line (see the stylesheet), so a long value cannot
    // Grow the row past the virtualizer's fixed height. The title carries the
    // Whole value to a pointer; an empty field gets no tooltip.
    return (
      <td
        className={cell.elementClass}
        style={cell.style}
        title={textValue(value ?? "").trim() || undefined}
      >
        {resolvePlainDataContent(
          value,
          textValue(value ?? "").trim().length === 0,
          rowMarks[column.key],
        )}
      </td>
    );
  };

export default NoteRowDataCell;
