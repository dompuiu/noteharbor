/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Picker row renders the aligned checkbox, thumbnail, identity and status grid. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show, createMemo } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
  readonly thumbContent: ReadonlyContent;
  /* jscpd:ignore-end */
}

interface PickerRowPartProperties {
  readonly properties: ShowcaseNotePickerRowProperties;
  readonly view: PickerRowView;
}

interface PickerRowCatalogStatusProperties {
  readonly catalogFinder: boolean;
  readonly view: PickerRowView;
}

const { firstAvailableNoteImage: firstAvailableNoteImageSolid } =
    showcaseImagesModule,
  {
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
  } = showcaseNotePickerRowHelpersModule,
  PickerThumbPreview = function PickerThumbPreview(
    properties: PickerRowPartProperties,
  ): JSX.Element {
    return (
      <Show when={properties.view.previewPath}>
        <span
          class={thumbPreviewClassNameSolid(
            properties.properties.previewVisible,
          )}
          style={thumbPreviewStyleSolid(properties.properties.previewOffsetY)}
        >
          <Show when={properties.properties.previewVisible}>
            <img alt="" decoding="async" src={properties.view.previewPath} />
          </Show>
        </span>
      </Show>
    );
  },
  ThumbFrame = function ThumbFrame(properties: {
    readonly content: ReadonlyContent;
  }): JSX.Element {
    return (
      <span class="showcase-note-row-thumb-frame">{properties.content}</span>
    );
  },
  PickerRowCollection = function PickerRowCollection(properties: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <span
        class="showcase-note-row-collection"
        title={optionalTextSolid(properties.note.collection_name)}
      >
        {textOrDashSolid(properties.note.collection_name)}
      </span>
    );
  },
  PickerRowStatus = function PickerRowStatus(properties: {
    readonly status: string;
    readonly statusTone: string;
  }): JSX.Element {
    return (
      <span
        class={`showcase-note-row-status showcase-note-row-status--${properties.statusTone}`}
      >
        {properties.status}
      </span>
    );
  },
  PickerRowCatalogStatus = function PickerRowCatalogStatus(
    properties: PickerRowCatalogStatusProperties,
  ): JSX.Element {
    return (
      <Show when={properties.catalogFinder}>
        <PickerRowStatus
          status={properties.view.status}
          statusTone={properties.view.statusTone}
        />
      </Show>
    );
  },
  PickerRowIdentity = function PickerRowIdentity(properties: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <>
        <span class="showcase-note-row-main">
          {noteCaptionSolid(properties.note)}
        </span>
        <span class="showcase-note-row-catalog">
          {textOrDashSolid(properties.note.catalog_number)}
        </span>
      </>
    );
  },
  PickerRowGradingCollection = function PickerRowGradingCollection(
    properties: PickerRowPartProperties,
  ): JSX.Element {
    return (
      <>
        <span
          class="showcase-note-row-grading"
          title={properties.view.grading || undefined}
        >
          {properties.view.grading || "—"}
        </span>
        <PickerRowCollection note={properties.properties.note} />
        <PickerRowCatalogStatus
          catalogFinder={properties.properties.catalogFinder}
          view={properties.view}
        />
      </>
    );
  },
  PickerRowThumb = function PickerRowThumb(
    properties: PickerRowPartProperties,
  ): JSX.Element {
    return (
      <span
        aria-hidden="true"
        class="showcase-note-row-thumb"
        onMouseEnter={(): void => {
          createThumbEnterSolid(
            properties.view.previewPath,
            properties.properties.onShowPreview,
          )();
        }}
        onMouseLeave={(): void => {
          properties.properties.onHidePreview();
        }}
        ref={(element: LockedHTMLElement | null): void => {
          properties.properties.registerThumb(element);
        }}
      >
        <ThumbFrame content={properties.view.thumbContent} />
        <PickerThumbPreview
          properties={properties.properties}
          view={properties.view}
        />
      </span>
    );
  },
  rowViewForSolid = function rowViewForSolid(
    properties: ShowcaseNotePickerRowProperties,
  ): PickerRowView {
    const image = firstAvailableNoteImageSolid(properties.note),
      { status, statusTone } = pickerStatusSolid(
        properties.added,
        properties.note.owned,
      );
    return {
      grading: noteGradingSolid(properties.note),
      previewPath: previewPathForSolid(properties.note, image),
      rowClassName: rowClassNameForSolid(
        properties.catalogFinder,
        properties.added,
      ),
      rowTitle: rowTitleForSolid(properties.added),
      status,
      statusTone,
      thumbContent: thumbContentForSolid(image),
    };
  },
  ShowcaseNotePickerRow = function ShowcaseNotePickerRow(
    properties: ShowcaseNotePickerRowProperties,
  ): JSX.Element {
    const view = createMemo((): PickerRowView => rowViewForSolid(properties));
    return (
      <label class={view().rowClassName} title={view().rowTitle}>
        <input
          aria-label={pickerRowAriaLabelSolid(properties.note, view().grading)}
          checked={properties.added || properties.selected}
          disabled={properties.added}
          onBlur={(): void => {
            properties.onBlur();
          }}
          onChange={(): void => {
            properties.onToggle();
          }}
          onFocus={(): void => {
            properties.onFocus();
          }}
          type="checkbox"
        />
        <PickerRowThumb properties={properties} view={view()} />
        <PickerRowIdentity note={properties.note} />
        <PickerRowGradingCollection properties={properties} view={view()} />
      </label>
    );
  };

export default ShowcaseNotePickerRow;
