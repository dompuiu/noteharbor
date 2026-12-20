import type { Note } from "../types/domain";
import ScrapedDetailsPanel from "./ScrapedDetailsPanel";
import noteLabelsModule from "../lib/noteLabels";
import tableColumnsModule from "../lib/tableColumns";

// A missing value reads as the table's muted dash, so an absent field never
// Looks like a different kind of thing in the room than it does in a row.
let { getNoteTitle } = noteLabelsModule,
  { gradeTier } = tableColumnsModule,
  NoteValue = function NoteValue({
    value,
  }: {
    value: string | number | undefined;
  }) {
    const text = String(value ?? "").trim();

    return text || <span className="muted">-</span>;
  };

const SlideMeta = function SlideMeta({ note }: { note: Note }) {
  let content;
  if (note.grade) {
    content = (
      <span className={`slide-grade slide-grade--${gradeTier(note.grade)}`}>
        {note.grade}
      </span>
    );
  } else {
    content = <span className="muted">-</span>;
  }
  return (
    <div className="slide-meta">
      <div>
        {Boolean(note.grading_company) && (
          <p className="eyebrow">{note.grading_company}</p>
        )}
        <h1>{getNoteTitle(note)}</h1>
        <p className="slide-issue">
          <NoteValue value={note.issue_date} />
        </p>
      </div>
      <div className="detail-grid">
        <p>
          <strong>Catalog:</strong> <NoteValue value={note.catalog_number} />
        </p>
        <p>
          <strong>Grade:</strong> {content}
        </p>
        <p>
          <strong>Serial:</strong> <NoteValue value={note.serial} />
        </p>
        <p>
          <strong>Watermark:</strong> <NoteValue value={note.watermark} />
        </p>
      </div>
      <ScrapedDetailsPanel note={note} />
      {Boolean(String(note.notes ?? "").trim()) && (
        <p className="slide-notes">{note.notes}</p>
      )}
      <div className="tag-list">
        {note.tags.map((tag) => (
          <span className="tag" key={tag.id || tag.name}>
            {tag.name}
          </span>
        ))}
      </div>
    </div>
  );
};

export default SlideMeta;
