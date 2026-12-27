import type { CSSProperties, JSX } from "react";
import type DomainTypes from "../types/domain";
import showcaseImagesModule from "../lib/showcase-images";

// One picker row: the aligned grid of checkbox, thumbnail, caption, catalog
// Number, grading, collection and Owned/Seen state, plus the hover preview.
const { firstAvailableNoteImage, pickNoteImage } = showcaseImagesModule,
  noteCaption = function noteCaption(note: DomainTypes.Note): string {
    return [(note.denomination ?? "").trim(), (note.issue_date ?? "").trim()]
      .filter(Boolean)
      .join(" · ");
  },
  // A note's grading as one quiet value: a bare `66 EPQ` is ambiguous across
  // Companies, so the company that graded the note leads its grade.
  noteGrading = function noteGrading(
    note: DomainTypes.Note | undefined,
  ): string {
    const company = (note?.grading_company ?? "").trim(),
      grade = (note?.grade ?? "").trim();

    return [company, grade].filter(Boolean).join(" ");
  },
  textOrDash = function textOrDash(value: string | undefined): string {
    if (value === undefined || value.length === 0) {
      return "—";
    }
    return value;
  },
  optionalText = function optionalText(
    value: string | undefined,
  ): string | undefined {
    if (value === undefined || value.length === 0) {
      return undefined;
    }
    return value;
  },
  previewPathFor = function previewPathFor(
    note: DomainTypes.Note,
    image: LockNode<ReturnType<typeof firstAvailableNoteImage>>,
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
    image: LockNode<ReturnType<typeof firstAvailableNoteImage>>,
  ): JSX.Element {
    if (image) {
      return <img alt="" decoding="async" loading="lazy" src={image.path} />;
    }
    return <span className="showcase-note-row-thumb-empty">No image</span>;
  },
  thumbPreviewClassName = function thumbPreviewClassName(
    isVisible: boolean,
  ): string {
    if (isVisible) {
      return "showcase-thumb-preview is-visible";
    }
    return "showcase-thumb-preview";
  },
  thumbPreviewStyle = function thumbPreviewStyle(
    previewOffsetY: number,
  ): CSSProperties & {
    readonly "--showcase-thumb-preview-offset": string;
  } {
    return {
      "--showcase-thumb-preview-offset": `${previewOffsetY}px`,
    };
  },
  pickerRowAriaLabel = function pickerRowAriaLabel(
    note: DomainTypes.Note,
    grading: string,
  ): string {
    return [
      noteCaption(note),
      note.catalog_number,
      grading,
      note.collection_name,
    ]
      .filter(Boolean)
      .join(" ");
  },
  createThumbEnter = function createThumbEnter(
    previewPath: string,
    onShowPreview: () => void,
  ): () => void {
    return (): void => {
      if (previewPath) {
        onShowPreview();
      }
    };
  },
  showcaseNotePickerRowHelpersModule = {
    createThumbEnter,
    noteCaption,
    noteGrading,
    optionalText,
    pickerRowAriaLabel,
    pickerStatus,
    previewPathFor,
    rowClassNameFor,
    rowTitleFor,
    textOrDash,
    thumbContentFor,
    thumbPreviewClassName,
    thumbPreviewStyle,
  };

export default showcaseNotePickerRowHelpersModule;
