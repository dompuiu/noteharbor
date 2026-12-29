/* oxlint-disable eslint/sort-imports -- Picker row helpers compute the aligned row labels, status and preview presentation. */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import showcaseImagesModule from "../lib/showcase-images";

// One picker row: the aligned grid of checkbox, thumbnail, caption, catalog
// Number, grading, collection and Owned/Seen state, plus the hover preview.
const {
    firstAvailableNoteImage: firstAvailableNoteImageSolid,
    pickNoteImage: pickNoteImageSolid,
  } = showcaseImagesModule,
  noteCaptionSolid = function noteCaptionSolid(note: DomainTypes.Note): string {
    return [(note.denomination ?? "").trim(), (note.issue_date ?? "").trim()]
      .filter(Boolean)
      .join(" · ");
  },
  // A note's grading as one quiet value: a bare `66 EPQ` is ambiguous across
  // Companies, so the company that graded the note leads its grade.
  noteGradingSolid = function noteGradingSolid(
    note: DomainTypes.Note | undefined,
  ): string {
    const company = (note?.grading_company ?? "").trim(),
      grade = (note?.grade ?? "").trim();

    return [company, grade].filter(Boolean).join(" ");
  },
  textOrDashSolid = function textOrDashSolid(
    value: string | undefined,
  ): string {
    if (value === undefined || value.length === 0) {
      return "—";
    }
    return value;
  },
  optionalTextSolid = function optionalTextSolid(
    value: string | undefined,
  ): string | undefined {
    if (value === undefined || value.length === 0) {
      return undefined;
    }
    return value;
  },
  previewPathForSolid = function previewPathForSolid(
    note: DomainTypes.Note,
    image: LockNode<ReturnType<typeof firstAvailableNoteImageSolid>>,
  ): string {
    if (image) {
      return pickNoteImageSolid(note, image.type, "full") || image.path;
    }
    return "";
  },
  pickerStatusSolid = function pickerStatusSolid(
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
  rowClassNameForSolid = function rowClassNameForSolid(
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
  rowTitleForSolid = function rowTitleForSolid(
    isAdded: boolean,
  ): string | undefined {
    if (isAdded) {
      return "Already in this Showcase";
    }
    return undefined;
  },
  thumbContentForSolid = function thumbContentForSolid(
    image: LockNode<ReturnType<typeof firstAvailableNoteImageSolid>>,
  ): JSX.Element {
    if (image) {
      return <img alt="" decoding="async" loading="lazy" src={image.path} />;
    }
    return <span class="showcase-note-row-thumb-empty">No image</span>;
  },
  thumbPreviewClassNameSolid = function thumbPreviewClassNameSolid(
    isVisible: boolean,
  ): string {
    if (isVisible) {
      return "showcase-thumb-preview is-visible";
    }
    return "showcase-thumb-preview";
  },
  thumbPreviewStyleSolid = function thumbPreviewStyleSolid(
    previewOffsetY: number,
  ): JSX.CSSProperties & {
    readonly "--showcase-thumb-preview-offset": string;
  } {
    return {
      "--showcase-thumb-preview-offset": `${previewOffsetY}px`,
    };
  },
  pickerRowAriaLabelSolid = function pickerRowAriaLabelSolid(
    note: DomainTypes.Note,
    grading: string,
  ): string {
    return [
      noteCaptionSolid(note),
      note.catalog_number,
      grading,
      note.collection_name,
    ]
      .filter(Boolean)
      .join(" ");
  },
  createThumbEnterSolid = function createThumbEnterSolid(
    previewPath: string,
    onShowPreview: () => void,
  ): () => void {
    return (): void => {
      if (previewPath) {
        onShowPreview();
      }
    };
  },
  showcaseNotePickerRowHelpersModuleSolid = {
    createThumbEnter: createThumbEnterSolid,
    noteCaption: noteCaptionSolid,
    noteGrading: noteGradingSolid,
    optionalText: optionalTextSolid,
    pickerRowAriaLabel: pickerRowAriaLabelSolid,
    pickerStatus: pickerStatusSolid,
    previewPathFor: previewPathForSolid,
    rowClassNameFor: rowClassNameForSolid,
    rowTitleFor: rowTitleForSolid,
    textOrDash: textOrDashSolid,
    thumbContentFor: thumbContentForSolid,
    thumbPreviewClassName: thumbPreviewClassNameSolid,
    thumbPreviewStyle: thumbPreviewStyleSolid,
  };

export default showcaseNotePickerRowHelpersModuleSolid;
