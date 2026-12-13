import type { CSSProperties } from "react";
import { firstAvailableNoteImage, pickNoteImage } from "../lib/showcaseImages";
import type { Note } from "../types/domain";

function noteCaption(note: Note): string {
  return [
    String(note.denomination ?? "").trim(),
    String(note.issue_date ?? "").trim(),
  ]
    .filter(Boolean)
    .join(" · ");
}

// A note's grading as one quiet value: a bare `66 EPQ` is ambiguous across
// companies, so the company that graded the note leads its grade.
function noteGrading(note: Note | null | undefined): string {
  const company = String(note?.grading_company ?? "").trim();
  const grade = String(note?.grade ?? "").trim();

  return [company, grade].filter(Boolean).join(" ");
}

interface ShowcaseNotePickerRowProps {
  added: boolean;
  catalogFinder: boolean;
  note: Note;
  previewOffsetY: number;
  previewVisible: boolean;
  selected: boolean;
  onBlur: () => void;
  onFocus: () => void;
  onHidePreview: () => void;
  onShowPreview: () => void;
  onToggle: () => void;
  registerThumb: (element: HTMLElement | null) => void;
}

// One picker row: the aligned grid of checkbox, thumbnail, caption, catalog
// number, grading, collection and Owned/Seen state, plus the hover preview.
export function ShowcaseNotePickerRow({
  added,
  catalogFinder,
  note,
  previewOffsetY,
  previewVisible,
  selected,
  onBlur,
  onFocus,
  onHidePreview,
  onShowPreview,
  onToggle,
  registerThumb,
}: ShowcaseNotePickerRowProps) {
  const image = firstAvailableNoteImage(note);
  const previewPath = image
    ? pickNoteImage(note, image.type, "full") || image.path
    : "";
  const statusTone = added ? "added" : note.owned ? "owned" : "seen";
  const status = added ? "Added" : note.owned ? "Owned" : "Seen";
  const grading = noteGrading(note);

  return (
    <label
        className={`showcase-note-row${catalogFinder ? " showcase-note-row--catalog" : ""}${added ? " showcase-note-row--added" : ""}`}
        title={added ? "Already in this Showcase" : undefined}
      >
        <input
          aria-label={[
            noteCaption(note),
            note.catalog_number,
            grading,
            note.collection_name,
          ]
            .filter(Boolean)
            .join(" ")}
          checked={added || selected}
          disabled={added}
          onChange={onToggle}
          onBlur={onBlur}
          onFocus={onFocus}
          type="checkbox"
        />
        <span
          aria-hidden="true"
          className="showcase-note-row-thumb"
          onMouseEnter={() => {
            if (previewPath) {
              onShowPreview();
            }
          }}
          onMouseLeave={onHidePreview}
          ref={registerThumb}
        >
          <span className="showcase-note-row-thumb-frame">
            {image ? (
              <img alt="" loading="lazy" src={image.path} />
            ) : (
              <span className="showcase-note-row-thumb-empty">No image</span>
            )}
          </span>
          {previewPath ? (
            <span
              className={`showcase-thumb-preview${previewVisible ? " is-visible" : ""}`}
              style={
                {
                  "--showcase-thumb-preview-offset": `${previewOffsetY}px`,
                } as CSSProperties
              }
            >
              {previewVisible ? <img alt="" src={previewPath} /> : null}
            </span>
          ) : null}
        </span>
        <span className="showcase-note-row-main">{noteCaption(note)}</span>
        <span className="showcase-note-row-catalog">
          {note.catalog_number || "—"}
        </span>
        <span
          className="showcase-note-row-grading"
          title={grading || undefined}
        >
          {grading || "—"}
        </span>
        <span
          className="showcase-note-row-collection"
          title={note.collection_name || undefined}
        >
          {note.collection_name || "—"}
        </span>
        {catalogFinder ? (
          <span
            className={`showcase-note-row-status showcase-note-row-status--${statusTone}`}
          >
            {status}
          </span>
        ) : null}
    </label>
  );
}
