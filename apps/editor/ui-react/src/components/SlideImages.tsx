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

  return (
    <div className="slide-images">
      {hasSlideImages ? (
        items.map((item) => {
          const { thumb } = item,
            plateFailed = thumb != null && failedSources.has(thumb),
            plateFileName = plateFailed
              ? fileNameFromPath(thumb) || "Image file"
              : null;

          return (
            <button
              key={item.kind}
              aria-label={
                plateFailed
                  ? `${item.label} image unavailable: ${plateFileName}`
                  : `Enlarge ${item.label.toLowerCase()} image`
              }
              className="slide-thumb-btn"
              disabled={plateFailed}
              onClick={(event) => onOpen(item.kind, event.currentTarget)}
              onFocus={() => onPreload(item)}
              onMouseEnter={() => onPreload(item)}
              title={plateFailed ? "Image unavailable" : "Click to enlarge"}
              type="button"
            >
              {thumb ? (
                <SlidePlate
                  alt={item.alt}
                  failed={plateFailed}
                  fileName={plateFileName ?? undefined}
                  holdFull={holdFull}
                  onError={() => onFail(thumb)}
                  src={item.slide}
                  thumb={thumb}
                />
              ) : (
                <div className="slide-thumb-placeholder">
                  No scraped image yet
                </div>
              )}
              <span className="slide-thumb-label">{item.label}</span>
            </button>
          );
        })
      ) : (
        <div className="slide-empty-state">
          <p className="eyebrow">No images</p>
          <p>
            {readOnly
              ? "This note has no images."
              : "No images yet. Press E to edit this note and add the front and back."}
          </p>
        </div>
      )}
    </div>
  );
};
