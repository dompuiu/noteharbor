import slideshowPreviewModule, {
  type PreviewItem,
} from "../lib/slideshow-preview";
import SlidePlate from "./slide-plate";

interface SlideImagesProperties {
  failedSources: Set<string>;
  holdFull: boolean;
  items: PreviewItem[];
  onFail: (source: string) => void;
  onOpen: (kind: string, trigger: HTMLButtonElement) => void;
  onPreload: (item: PreviewItem) => void;
  readOnly: boolean;
}

// The room's plate strip. Each face is a button that enlarges the image in the
// Popover; the trigger element is handed back so closing the popover can
// Return focus to it.
const { fileNameFromPath } = slideshowPreviewModule,
  plateDetailsFor = function plateDetailsFor(
    item: PreviewItem,
    failedSources: Set<string>,
  ): {
    ariaLabel: string;
    failed: boolean;
    fileName: string | undefined;
    title: string;
  } {
    const { thumb } = item,
      isFailed = thumb != undefined && failedSources.has(thumb);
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
    failed: boolean;
    fileName: string | undefined;
    holdFull: boolean;
    item: PreviewItem;
    onFail: (source: string) => void;
    thumb: string | undefined;
  }) {
    if (thumb) {
      return (
        <SlidePlate
          alt={item.alt}
          failed={failed}
          fileName={fileName}
          holdFull={holdFull}
          onError={() => onFail(thumb)}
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
    failedSources: Set<string>;
    holdFull: boolean;
    item: PreviewItem;
    onFail: (source: string) => void;
    onOpen: (kind: string, trigger: HTMLButtonElement) => void;
    onPreload: (item: PreviewItem) => void;
  }) {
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
        onClick={(event) => onOpen(item.kind, event.currentTarget)}
        onFocus={() => onPreload(item)}
        onMouseEnter={() => onPreload(item)}
        title={details.title}
        type="button"
      >
        {content}
        <span className="slide-thumb-label">{item.label}</span>
      </button>
    );
  },
  slideEmptyContent = function slideEmptyContent(isReadOnly: boolean) {
    let content;
    if (isReadOnly) {
      content = "This note has no images.";
    } else {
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
  }: SlideImagesProperties) {
    const hasSlideImages = items.some((item) => item.thumb);

    let content;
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
    } else {
      content = slideEmptyContent(readOnly);
    }
    return <div className="slide-images">{content}</div>;
  };

export default SlideImages;
