import { getNoteTitle } from "../lib/noteLabels";
import { gradeTier } from "../lib/tableColumns";
import { ScrapedDetailsPanel } from "./ScrapedDetailsPanel";
import type { Note } from "../types/domain";

// A missing value reads as the table's muted dash, so an absent field never
// Looks like a different kind of thing in the room than it does in a row.
let NoteValue = function NoteValue({
  value,
}: {
  value: string | number | null | undefined;
}) {
  const text = String(value ?? "").trim();

  return text || <span className="muted">-</span>;
};

export const SlideMeta = function SlideMeta({ note }: { note: Note }) {
  return (
    <div className="slide-meta">
      <div>
        {note.grading_company ? (
          <p className="eyebrow">{note.grading_company}</p>
        ) : null}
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
          <strong>Grade:</strong>{" "}
          {note.grade ? (
            <span
              className={`slide-grade slide-grade--${gradeTier(note.grade)}`}
            >
              {note.grade}
            </span>
          ) : (
            <span className="muted">-</span>
          )}
        </p>
        <p>
          <strong>Serial:</strong> <NoteValue value={note.serial} />
        </p>
        <p>
          <strong>Watermark:</strong> <NoteValue value={note.watermark} />
        </p>
      </div>
      <ScrapedDetailsPanel note={note} />
      {String(note.notes ?? "").trim() ? (
        <p className="slide-notes">{note.notes}</p>
      ) : null}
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
