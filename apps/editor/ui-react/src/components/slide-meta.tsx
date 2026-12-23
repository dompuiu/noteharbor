import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ScrapedDetailsPanel from "./scraped-details-panel";
import noteLabelsModule from "../lib/note-labels";
import tableColumnsModule from "../lib/table-columns";

// A missing value reads as the table's muted dash, so an absent field never
// Looks like a different kind of thing in the room than it does in a row.
const { getNoteTitle } = noteLabelsModule,
  { gradeTier } = tableColumnsModule,
  NoteValue = function NoteValue({
    value,
  }: {
    readonly value: string | number | undefined;
  }): string | JSX.Element {
    const text = String(value ?? "").trim();

    return text || <span className="muted">-</span>;
  },
  SlideIssue = function SlideIssue({
    issueDate,
  }: {
    readonly issueDate: string | undefined;
  }): JSX.Element {
    return (
      <p className="slide-issue">
        <NoteValue value={issueDate} />
      </p>
    );
  },
  SlideDetailField = function SlideDetailField({
    label,
    value,
  }: {
    readonly label: string;
    readonly value: string | number | undefined;
  }): JSX.Element {
    return (
      <p>
        <strong>{label}</strong> <NoteValue value={value} />
      </p>
    );
  },
  SlideGradeValue = function SlideGradeValue({
    grade,
  }: {
    readonly grade: string | undefined;
  }): JSX.Element {
    if (grade !== undefined && grade.length > 0) {
      return (
        <span className={`slide-grade slide-grade--${gradeTier(grade)}`}>
          {grade}
        </span>
      );
    }
    return <span className="muted">-</span>;
  },
  SlideGradeField = function SlideGradeField({
    grade,
  }: {
    readonly grade: string | undefined;
  }): JSX.Element {
    return (
      <p>
        <strong>Grade:</strong> <SlideGradeValue grade={grade} />
      </p>
    );
  },
  SlideMeta = function SlideMeta({
    note,
  }: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <div className="slide-meta">
        <div>
          {Boolean(note.grading_company) && (
            <p className="eyebrow">{note.grading_company}</p>
          )}
          <h1>{getNoteTitle(note)}</h1>
          <SlideIssue issueDate={note.issue_date} />
        </div>
        <div className="detail-grid">
          <SlideDetailField label="Catalog:" value={note.catalog_number} />
          <SlideGradeField grade={note.grade} />
          <SlideDetailField label="Serial:" value={note.serial} />
          <SlideDetailField label="Watermark:" value={note.watermark} />
        </div>
        <ScrapedDetailsPanel note={note} />
        {Boolean((note.notes ?? "").trim()) && (
          <p className="slide-notes">{note.notes}</p>
        )}
        <div className="tag-list">
          {note.tags.map((tag) => {
            const returnValue = (
              <span className="tag" key={tag.id || tag.name}>
                {tag.name}
              </span>
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  };

export default SlideMeta;
