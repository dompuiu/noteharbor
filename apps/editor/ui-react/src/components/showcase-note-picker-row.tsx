"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import showcaseImagesModule from "../lib/showcase-images";
import showcaseNotePickerRowHelpersModule from "./showcase-note-picker-row-helpers";

interface ShowcaseNotePickerRowProperties {
  readonly added: boolean;
  readonly catalogFinder: boolean;
  readonly note: DomainTypes.Note;
  readonly previewOffsetY: number;
  readonly previewVisible: boolean;
  readonly selected: boolean;
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onHidePreview: () => void;
  readonly onShowPreview: () => void;
  readonly onToggle: () => void;
  readonly registerThumb: (element: LockedHTMLElement | null) => void;
}

interface PickerRowView {
  readonly grading: string;
  readonly previewPath: string;
  readonly rowClassName: string;
  readonly rowTitle: string | undefined;
  readonly status: string;
  readonly statusTone: string;
  readonly thumbContent: LockedReactNode;
}

interface PickerRowPartProperties {
  readonly properties: ShowcaseNotePickerRowProperties;
  readonly view: PickerRowView;
}

interface PickerRowCatalogStatusProperties {
  readonly catalogFinder: boolean;
  readonly view: PickerRowView;
}

const { firstAvailableNoteImage } = showcaseImagesModule,
  {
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
  } = showcaseNotePickerRowHelpersModule,
  PickerThumbPreview = function PickerThumbPreview({
    properties,
    view,
  }: PickerRowPartProperties): JSX.Element | undefined {
    if (!view.previewPath) {
      return undefined;
    }
    return (
      <span
        className={thumbPreviewClassName(properties.previewVisible)}
        style={thumbPreviewStyle(properties.previewOffsetY)}
      >
        {properties.previewVisible && (
          <img alt="" decoding="async" src={view.previewPath} />
        )}
      </span>
    );
  },
  ThumbFrame = function ThumbFrame({
    content,
  }: {
    readonly content: LockedReactNode;
  }): JSX.Element {
    return <span className="showcase-note-row-thumb-frame">{content}</span>;
  },
  checkboxProperties = function checkboxProperties(
    properties: ShowcaseNotePickerRowProperties,
    grading: string,
  ): ComponentProps<"input"> {
    return {
      "aria-label": pickerRowAriaLabel(properties.note, grading),
      checked: properties.added || properties.selected,
      disabled: properties.added,
      onBlur: properties.onBlur,
      onChange: properties.onToggle,
      onFocus: properties.onFocus,
      type: "checkbox",
    };
  },
  PickerRowCollection = function PickerRowCollection({
    note,
  }: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <span
        className="showcase-note-row-collection"
        title={optionalText(note.collection_name)}
      >
        {textOrDash(note.collection_name)}
      </span>
    );
  },
  PickerRowStatus = function PickerRowStatus({
    status,
    statusTone,
  }: {
    readonly status: string;
    readonly statusTone: string;
  }): JSX.Element {
    return (
      <span
        className={`showcase-note-row-status showcase-note-row-status--${statusTone}`}
      >
        {status}
      </span>
    );
  },
  PickerRowCatalogStatus = function PickerRowCatalogStatus({
    catalogFinder,
    view,
  }: PickerRowCatalogStatusProperties): JSX.Element | undefined {
    if (!catalogFinder) {
      return undefined;
    }
    return (
      <PickerRowStatus status={view.status} statusTone={view.statusTone} />
    );
  },
  PickerRowIdentity = function PickerRowIdentity({
    note,
  }: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <>
        <span className="showcase-note-row-main">{noteCaption(note)}</span>
        <span className="showcase-note-row-catalog">
          {textOrDash(note.catalog_number)}
        </span>
      </>
    );
  },
  PickerRowGradingCollection = function PickerRowGradingCollection({
    properties,
    view,
  }: PickerRowPartProperties): JSX.Element {
    return (
      <>
        <span
          className="showcase-note-row-grading"
          title={view.grading || undefined}
        >
          {view.grading || "—"}
        </span>
        <PickerRowCollection note={properties.note} />
        <PickerRowCatalogStatus
          catalogFinder={properties.catalogFinder}
          view={view}
        />
      </>
    );
  },
  PickerRowThumb = function PickerRowThumb({
    properties,
    view,
  }: PickerRowPartProperties): JSX.Element {
    return (
      <span
        aria-hidden="true"
        className="showcase-note-row-thumb"
        onMouseEnter={createThumbEnter(
          view.previewPath,
          properties.onShowPreview,
        )}
        onMouseLeave={properties.onHidePreview}
        ref={properties.registerThumb}
      >
        <ThumbFrame content={view.thumbContent} />
        <PickerThumbPreview properties={properties} view={view} />
      </span>
    );
  },
  rowViewFor = function rowViewFor({
    added,
    catalogFinder,
    note,
  }: ShowcaseNotePickerRowProperties): PickerRowView {
    const image = firstAvailableNoteImage(note),
      { status, statusTone } = pickerStatus(added, note.owned);
    return {
      grading: noteGrading(note),
      previewPath: previewPathFor(note, image),
      rowClassName: rowClassNameFor(catalogFinder, added),
      rowTitle: rowTitleFor(added),
      status,
      statusTone,
      thumbContent: thumbContentFor(image),
    };
  },
  ShowcaseNotePickerRow = function ShowcaseNotePickerRow(
    properties: ShowcaseNotePickerRowProperties,
  ): JSX.Element {
    const view = rowViewFor(properties);
    return (
      <label className={view.rowClassName} title={view.rowTitle}>
        <input {...checkboxProperties(properties, view.grading)} />
        <PickerRowThumb properties={properties} view={view} />
        <PickerRowIdentity note={properties.note} />
        <PickerRowGradingCollection properties={properties} view={view} />
      </label>
    );
  };

export default ShowcaseNotePickerRow;
