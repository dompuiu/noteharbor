import type { CSSProperties, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import showcaseImagesModule from "../lib/showcase-images";

// One picker row: the aligned grid of checkbox, thumbnail, caption, catalog
// Number, grading, collection and Owned/Seen state, plus the hover preview.
const { firstAvailableNoteImage, pickNoteImage } = showcaseImagesModule,
  noteCaption = function noteCaption(note: DomainTypes.Note): string {
    return [
      String(note.denomination ?? "").trim(),
      String(note.issue_date ?? "").trim(),
    ]
      .filter(Boolean)
      .join(" · ");
  },
  // A note's grading as one quiet value: a bare `66 EPQ` is ambiguous across
  // Companies, so the company that graded the note leads its grade.
  noteGrading = function noteGrading(
    note: DomainTypes.Note | undefined,
  ): string {
    const company = String(note?.grading_company ?? "").trim(),
      grade = String(note?.grade ?? "").trim();

    return [company, grade].filter(Boolean).join(" ");
  },
  previewPathFor = function previewPathFor(
    note: DomainTypes.Note,
    image: ReturnType<typeof firstAvailableNoteImage>,
  ): string {
    if (image) {
      return pickNoteImage(note, image.type, "full") || image.path;
    }
    return "";
  },
  pickerStatus = function pickerStatus(
    isAdded: boolean,
    isOwned: boolean,
  ): { status: string; statusTone: string } {
    if (isAdded) {
      return { status: "Added", statusTone: "added" };
    }
    if (isOwned) {
      return { status: "Owned", statusTone: "owned" };
    }
    return { status: "Seen", statusTone: "seen" };
  },
  rowClassNameFor = function rowClassNameFor(
    isCatalogFinder: boolean,
    isAdded: boolean,
  ): string {
    let elementClass = "showcase-note-row";
    if (isCatalogFinder) {
      elementClass += " showcase-note-row--catalog";
    }
    if (isAdded) {
      elementClass += " showcase-note-row--added";
    }
    return elementClass;
  },
  rowTitleFor = function rowTitleFor(isAdded: boolean): string | undefined {
    if (isAdded) {
      return "Already in this Showcase";
    }
    return undefined;
  },
  thumbContentFor = function thumbContentFor(
    image: ReturnType<typeof firstAvailableNoteImage>,
  ): ReactNode {
    if (image) {
      return <img alt="" loading="lazy" src={image.path} />;
    }
    return <span className="showcase-note-row-thumb-empty">No image</span>;
  },
  previewContentFor = function previewContentFor({
    previewOffsetY,
    previewPath,
    previewVisible,
  }: {
    previewOffsetY: number;
    previewPath: string;
    previewVisible: boolean;
  }): ReactNode {
    if (!previewPath) {
      return undefined;
    }
    let elementClass = "showcase-thumb-preview";
    if (previewVisible) {
      elementClass += " is-visible";
    }
    return (
      <span
        className={elementClass}
        style={
          {
            "--showcase-thumb-preview-offset": `${previewOffsetY}px`,
          } as CSSProperties
        }
      >
        {Boolean(previewVisible) && <img alt="" src={previewPath} />}
      </span>
    );
  },
  ShowcaseNotePickerRow = function ShowcaseNotePickerRow({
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
  }: ShowcaseNotePickerRowProperties) {
    const image = firstAvailableNoteImage(note),
      previewPath = previewPathFor(note, image),
      { status, statusTone } = pickerStatus(added, note.owned),
      grading = noteGrading(note),
      rowClassName = rowClassNameFor(catalogFinder, added),
      rowTitle = rowTitleFor(added),
      content = thumbContentFor(image),
      previewContent = previewContentFor({
        previewOffsetY,
        previewPath,
        previewVisible,
      });

    return (
      <label className={rowClassName} title={rowTitle}>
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
          {previewContent}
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
interface ShowcaseNotePickerRowProperties {
  added: boolean;
  catalogFinder: boolean;
  note: DomainTypes.Note;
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

export default ShowcaseNotePickerRow;
