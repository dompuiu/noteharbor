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

interface DenominationSourceLinkProperties {
  readonly denomination: string | undefined;
  readonly marks: readonly string[] | undefined;
  readonly url: string;
}

const { resolveCellAttributes, resolvePlainDataContent } = noteRowHelpersModule,
  { highlightTerms } = tableCellsModule,
  { gradeTier, noteField } = tableColumnsModule,
  stopAnchorClick = function stopAnchorClick(
    event: LockedReactMouseEvent<LockedHTMLAnchorElement>,
  ): void {
    event.stopPropagation();
  },
  resolveDataCellAttributes = function resolveDataCellAttributes(
    properties: NoteRowDataCellProperties,
  ): TableViewTypes.StickyCellAttributes {
    return resolveCellAttributes(properties.model, properties.column);
  },
  DenominationSourceLink = function DenominationSourceLink(
    properties: DenominationSourceLinkProperties,
  ): JSX.Element {
    return (
      <a
        draggable={false}
        href={properties.url}
        onClick={stopAnchorClick}
        rel="noreferrer"
        target="_blank"
      >
        {highlightTerms(properties.denomination, properties.marks)}
      </a>
    );
  },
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
    const { url } = note;
    if (url !== undefined && url.length > 0) {
      return (
        <DenominationSourceLink
          denomination={note.denomination}
          marks={marks}
          url={url}
        />
      );
    }
    return highlightTerms(note.denomination, marks);
  },
  NoteRowTagsCell = function NoteRowTagsCell(
    properties: NoteRowDataCellProperties,
  ): JSX.Element {
    const cell = resolveDataCellAttributes(properties);
    return (
      <td className={cell.elementClass} style={cell.style}>
        <TagsCell
          onApplyFilter={properties.handlers.onApplyTagFilter}
          tagPlan={properties.model.tagPlan}
          tags={properties.note.tags}
        />
      </td>
    );
  },
  // Grade is the first attribute a collector compares across a row, and
  // The one the catalogue is bought and sold on. It reads as a value, not
  // As more body text: tabular figures so columns of grades line up, and
  // A tint that separates the uncirculated band from the rest.
  NoteRowGradeCell = function NoteRowGradeCell(
    properties: NoteRowDataCellProperties,
  ): JSX.Element {
    const cell = resolveDataCellAttributes(properties),
      grade = (properties.note.grade ?? "").trim();
    return (
      <td
        className={cell.elementClass}
        style={cell.style}
        title={grade || undefined}
      >
        {resolveGradeContent(grade, properties.rowMarks.grade)}
      </td>
    );
  },
  // The denomination is the note's source link: collectors expect it to
  // Open the page the note came from, not the slideshow. The row itself
  // And the row menu's Open item still reach the Note slideshow. A note
  // Without a source URL renders as plain text.
  NoteRowDenominationCell = function NoteRowDenominationCell(
    properties: NoteRowDataCellProperties,
  ): JSX.Element {
    const cell = resolveDataCellAttributes(properties),
      title = textValue(properties.note.denomination).trim() || undefined;
    return (
      <td className={cell.elementClass} style={cell.style} title={title}>
        {resolveDenominationContent(
          properties.note,
          properties.rowMarks.denomination,
        )}
      </td>
    );
  },
  // The cell clips to one line (see the stylesheet), so a long value cannot
  // Grow the row past the virtualizer's fixed height. The title carries the
  // Whole value to a pointer; an empty field gets no tooltip.
  NoteRowPlainCell = function NoteRowPlainCell(
    properties: NoteRowDataCellProperties,
  ): JSX.Element {
    const cell = resolveDataCellAttributes(properties),
      value = noteField(properties.note, properties.column.key),
      title = textValue(value ?? "").trim();
    return (
      <td
        className={cell.elementClass}
        style={cell.style}
        title={title || undefined}
      >
        {resolvePlainDataContent(
          value,
          title.length === 0,
          properties.rowMarks[properties.column.key],
        )}
      </td>
    );
  },
  NoteRowDataCell = function NoteRowDataCell(
    properties: NoteRowDataCellProperties,
  ): JSX.Element {
    if (properties.column.isTags) {
      return <NoteRowTagsCell {...properties} />;
    }
    if (properties.column.key === "grade") {
      return <NoteRowGradeCell {...properties} />;
    }
    if (properties.column.key === "denomination") {
      return <NoteRowDenominationCell {...properties} />;
    }
    return <NoteRowPlainCell {...properties} />;
  };

export default NoteRowDataCell;
