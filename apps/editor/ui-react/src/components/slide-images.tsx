import slideshowPreviewModule, {
  type PreviewItem,
} from "../lib/slideshow-preview";
import type { JSX } from "react";
import SlidePlate from "./slide-plate";

interface SlideImagesProperties {
  readonly failedSources: Readonly<Set<string>>;
  readonly holdFull: boolean;
  readonly items: readonly PreviewItem[];
  readonly onFail: (source: string) => void;
  readonly onOpen: (kind: string, trigger: LockedHTMLButtonElement) => void;
  readonly onPreload: (item: PreviewItem) => void;
  readonly readOnly: boolean;
}

// The room's plate strip. Each face is a button that enlarges the image in the
// Popover; the trigger element is handed back so closing the popover can
// Return focus to it.
const { fileNameFromPath } = slideshowPreviewModule,
  plateDetailsFor = function plateDetailsFor(
    item: PreviewItem,
    failedSources: Readonly<Set<string>>,
  ): {
    ariaLabel: string;
    failed: boolean;
    fileName: string | undefined;
    title: string;
  } {
    const { thumb } = item,
      isFailed = thumb !== undefined && failedSources.has(thumb);
    if (!isFailed) {
      return {
        ariaLabel: `Enlarge ${item.label.toLowerCase()} image`,
        failed: isFailed,
        fileName: undefined,
        title: "Click to enlarge",
      };
    }

    {
      const fileName = fileNameFromPath(thumb) || "Image file";
      return {
        ariaLabel: `${item.label} image unavailable: ${fileName}`,
        failed: isFailed,
        fileName,
        title: "Image unavailable",
      };
    }
  },
  slidePlateContent = function slidePlateContent({
    failed,
    fileName,
    holdFull,
    item,
    onFail,
    thumb,
  }: {
    readonly failed: boolean;
    readonly fileName: string | undefined;
    readonly holdFull: boolean;
    readonly item: PreviewItem;
    readonly onFail: (source: string) => void;
    readonly thumb: string | undefined;
  }): JSX.Element {
    if (thumb !== undefined && thumb !== "") {
      return (
        <SlidePlate
          alt={item.alt}
          failed={failed}
          fileName={fileName}
          holdFull={holdFull}
          onError={() => {
            onFail(thumb);
          }}
          src={item.slide}
          thumb={thumb}
        />
      );
    }
    return <div className="slide-thumb-placeholder">No scraped image yet</div>;
  },
  slideThumbButton = function slideThumbButton({
    failedSources,
    holdFull,
    item,
    onFail,
    onOpen,
    onPreload,
  }: {
    readonly failedSources: Readonly<Set<string>>;
    readonly holdFull: boolean;
    readonly item: PreviewItem;
    readonly onFail: (source: string) => void;
    readonly onOpen: (kind: string, trigger: LockedHTMLButtonElement) => void;
    readonly onPreload: (item: PreviewItem) => void;
  }): JSX.Element {
    const details = plateDetailsFor(item, failedSources),
      content = slidePlateContent({
        failed: details.failed,
        fileName: details.fileName,
        holdFull,
        item,
        onFail,
        thumb: item.thumb,
      });

    return (
      <button
        key={item.kind}
        aria-label={details.ariaLabel}
        className="slide-thumb-btn"
        disabled={details.failed}
        onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) => {
          onOpen(item.kind, event.currentTarget);
        }}
        onFocus={() => {
          onPreload(item);
        }}
        onMouseEnter={() => {
          onPreload(item);
        }}
        title={details.title}
        type="button"
      >
        {content}
        <span className="slide-thumb-label">{item.label}</span>
      </button>
    );
  },
  slideEmptyContent = function slideEmptyContent(
    isReadOnly: boolean,
  ): JSX.Element {
    let content = "This note has no images.";
    if (!isReadOnly) {
      content =
        "No images yet. Press E to edit this note and add the front and back.";
    }
    return (
      <div className="slide-empty-state">
        <p className="eyebrow">No images</p>
        <p>{content}</p>
      </div>
    );
  },
  SlideImages = function SlideImages({
    failedSources,
    holdFull,
    items,
    onFail,
    onOpen,
    onPreload,
    readOnly,
  }: SlideImagesProperties): JSX.Element {
    const hasSlideImages = items.some(
      (item) => item.thumb !== undefined && item.thumb !== "",
    );

    let content: JSX.Element | JSX.Element[] = slideEmptyContent(readOnly);
    if (hasSlideImages) {
      content = items.map((item) => {
        const returnValue = slideThumbButton({
          failedSources,
          holdFull,
          item,
          onFail,
          onOpen,
          onPreload,
        });
        return returnValue;
      });
    }
    return <div className="slide-images">{content}</div>;
  };

export default SlideImages;
