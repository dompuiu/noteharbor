import type { CSSProperties } from "react";
import { firstAvailableNoteImage, pickNoteImage } from "../lib/showcaseImages";
import type { Note } from "../types/domain";

let noteCaption = function noteCaption(note: Note): string {
    return [
      String(note.denomination ?? "").trim(),
      String(note.issue_date ?? "").trim(),
    ]
      .filter(Boolean)
      .join(" · ");
  },
  // A note's grading as one quiet value: a bare `66 EPQ` is ambiguous across
  // Companies, so the company that graded the note leads its grade.
  noteGrading = function noteGrading(note: Note | null | undefined): string {
    const company = String(note?.grading_company ?? "").trim(),
      grade = String(note?.grade ?? "").trim();

    return [company, grade].filter(Boolean).join(" ");
  };

// One picker row: the aligned grid of checkbox, thumbnail, caption, catalog
// Number, grading, collection and Owned/Seen state, plus the hover preview.
export const ShowcaseNotePickerRow = function ShowcaseNotePickerRow({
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
  let previewPath,
    statusTone,
    status,
    grading,
    resolvedClassName,
    resolvedClassName2,
    resolvedTitle,
    content,
    content2;
  if (image) {
    previewPath = pickNoteImage(note, image.type, "full") || image.path;
  } else {
    previewPath = "";
  }

  if (added) {
    statusTone = "added";
  } else {
    if (note.owned) {
      statusTone = "owned";
    } else {
      statusTone = "seen";
    }
  }

  if (added) {
    status = "Added";
  } else {
    if (note.owned) {
      status = "Owned";
    } else {
      status = "Seen";
    }
  }

  grading = noteGrading(note);

  if (catalogFinder) {
    resolvedClassName = " showcase-note-row--catalog";
  } else {
    resolvedClassName = "";
  }

  if (added) {
    resolvedClassName2 = " showcase-note-row--added";
  } else {
    resolvedClassName2 = "";
  }

  if (added) {
    resolvedTitle = "Already in this Showcase";
  } else {
    resolvedTitle = undefined;
  }

  if (image) {
    content = <img alt="" loading="lazy" src={image.path} />;
  } else {
    content = <span className="showcase-note-row-thumb-empty">No image</span>;
  }

  if (previewPath) {
    let resolvedClassName3;
    if (previewVisible) {
      resolvedClassName3 = " is-visible";
    } else {
      resolvedClassName3 = "";
    }
    content2 = (
      <span
        className={`showcase-thumb-preview${resolvedClassName3}`}
        style={
          {
            "--showcase-thumb-preview-offset": `${previewOffsetY}px`,
          } as CSSProperties
        }
      >
        {Boolean(previewVisible) && <img alt="" src={previewPath} />}
      </span>
    );
  } else {
    content2 = null;
  }
  return (
    <label
      className={`showcase-note-row${resolvedClassName}${resolvedClassName2}`}
      title={resolvedTitle}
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
        <span className="showcase-note-row-thumb-frame">{content}</span>
        {content2}
      </span>
      <span className="showcase-note-row-main">{noteCaption(note)}</span>
      <span className="showcase-note-row-catalog">
        {note.catalog_number || "—"}
      </span>
      <span className="showcase-note-row-grading" title={grading || undefined}>
        {grading || "—"}
      </span>
      <span
        className="showcase-note-row-collection"
        title={note.collection_name || undefined}
      >
        {note.collection_name || "—"}
      </span>
      {Boolean(catalogFinder) && (
        <span
          className={`showcase-note-row-status showcase-note-row-status--${statusTone}`}
        >
          {status}
        </span>
      )}
    </label>
  );
};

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
