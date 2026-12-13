import type { ImagePanZoom } from "../lib/useImagePanZoom";
import type { PopoverImage } from "../lib/usePopoverImage";

interface ImagePopoverSurfaceProps {
  alt: string;
  canGoNext: boolean;
  canGoPrevious: boolean;
  image: PopoverImage;
  onEdit?: () => void;
  onNext: () => void;
  onPrevious: () => void;
  panZoom: ImagePanZoom;
  placeholderText?: string;
  src: string | null;
  thumb: string | null;
}

export function ImagePopoverSurface({
  alt,
  canGoNext,
  canGoPrevious,
  image,
  onEdit,
  onNext,
  onPrevious,
  panZoom,
  placeholderText,
  src,
  thumb,
}: ImagePopoverSurfaceProps) {
  const { displayedSrc, failImage, fileName, fullLoaded, hasImage } = image;

  return (
    <div className="image-popover-stage">
      <button
        aria-label="Show previous image"
        className="arrow-button image-popover-arrow"
        disabled={!canGoPrevious}
        onClick={onPrevious}
        type="button"
      >
        <span aria-hidden="true">&larr;</span>
      </button>

      <div
        className={panZoom.imageWrapClassName}
        ref={panZoom.imageWrapRef}
        style={panZoom.imageWrapStyle}
      >
        {hasImage ? (
          <>
            {displayedSrc ? (
              <img
                alt={alt}
                className="image-popover-full"
                decoding="sync"
                onDoubleClick={panZoom.toggleZoom}
                onDragStart={(e) => e.preventDefault()}
                onError={() => failImage(displayedSrc || src)}
                onLoad={panZoom.measureImage}
                onPointerCancel={panZoom.onImagePointerUp}
                onPointerDown={panZoom.onImagePointerDown}
                onPointerMove={panZoom.onImagePointerMove}
                onPointerUp={panZoom.onImagePointerUp}
                ref={panZoom.imageRef}
                src={displayedSrc}
                style={panZoom.imageStyle}
              />
            ) : null}
            {panZoom.showThumb ? (
              <img
                alt=""
                aria-hidden="true"
                className="image-popover-thumb"
                onError={() => failImage(thumb)}
                src={thumb ?? undefined}
              />
            ) : null}
          </>
        ) : (
          <div className="image-popover-empty-state">
            {image.imageFailed ? (
              <>
                <p className="eyebrow">Image unavailable</p>
                <p>This image file could not be loaded.</p>
                {fileName ? (
                  <p className="image-popover-empty-file">{fileName}</p>
                ) : null}
              </>
            ) : (
              <>
                <p className="eyebrow">No preview</p>
                <p>{placeholderText}</p>
              </>
            )}
            {onEdit ? (
              <button className="icon-link" onClick={onEdit} type="button">
                Edit note
              </button>
            ) : null}
          </div>
        )}
      </div>

      {hasImage && !fullLoaded ? (
        <span aria-hidden="true" className="image-loading-spinner" />
      ) : null}

      <button
        aria-label="Show next image"
        className="arrow-button image-popover-arrow"
        disabled={!canGoNext}
        onClick={onNext}
        type="button"
      >
        <span aria-hidden="true">&rarr;</span>
      </button>
    </div>
  );
}
