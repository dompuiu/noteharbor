import { fileNameFromPath } from "../lib/slideshowPreview";
import type { PreviewItem } from "../lib/slideshowPreview";
import { SlidePlate } from "./SlidePlate";

interface SlideImagesProps {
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
export const SlideImages = function SlideImages({
  failedSources,
  holdFull,
  items,
  onFail,
  onOpen,
  onPreload,
  readOnly,
}: SlideImagesProps) {
  const hasSlideImages = items.some((item) => item.thumb);

  let content;
  if (hasSlideImages) {
    content = items.map((item) => {
      const { thumb } = item,
        plateFailed = thumb != undefined && failedSources.has(thumb);
      let plateFileName, resolvedAriaLabel, resolvedTitle, content;
      if (plateFailed) {
        plateFileName = fileNameFromPath(thumb) || "Image file";
      } else {
        plateFileName = undefined;
      }

      if (plateFailed) {
        resolvedAriaLabel = `${item.label} image unavailable: ${plateFileName}`;
      } else {
        resolvedAriaLabel = `Enlarge ${item.label.toLowerCase()} image`;
      }

      if (plateFailed) {
        resolvedTitle = "Image unavailable";
      } else {
        resolvedTitle = "Click to enlarge";
      }

      if (thumb) {
        content = (
          <SlidePlate
            alt={item.alt}
            failed={plateFailed}
            fileName={plateFileName ?? undefined}
            holdFull={holdFull}
            onError={() => onFail(thumb)}
            src={item.slide}
            thumb={thumb}
          />
        );
      } else {
        content = (
          <div className="slide-thumb-placeholder">No scraped image yet</div>
        );
      }
      return (
        <button
          key={item.kind}
          aria-label={resolvedAriaLabel}
          className="slide-thumb-btn"
          disabled={plateFailed}
          onClick={(event) => onOpen(item.kind, event.currentTarget)}
          onFocus={() => onPreload(item)}
          onMouseEnter={() => onPreload(item)}
          title={resolvedTitle}
          type="button"
        >
          {content}
          <span className="slide-thumb-label">{item.label}</span>
        </button>
      );
    });
  } else {
    let content2;
    if (readOnly) {
      content2 = "This note has no images.";
    } else {
      content2 =
        "No images yet. Press E to edit this note and add the front and back.";
    }
    content = (
      <div className="slide-empty-state">
        <p className="eyebrow">No images</p>
        <p>{content2}</p>
      </div>
    );
  }
  return <div className="slide-images">{content}</div>;
};
