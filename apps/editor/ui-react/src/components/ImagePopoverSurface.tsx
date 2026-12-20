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

export const ImagePopoverSurface = function ImagePopoverSurface({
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
  const { displayedSrc, failImage, fileName, fullLoaded, hasImage } = image,
    {
      imageRef,
      imageStyle,
      imageWrapClassName,
      imageWrapRef,
      imageWrapStyle,
      measureImage,
      onImagePointerDown,
      onImagePointerMove,
      onImagePointerUp,
      showThumb,
      toggleZoom,
    } = panZoom;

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
        className={imageWrapClassName}
        ref={imageWrapRef}
        style={imageWrapStyle}
      >
        {hasImage ? (
          <>
            {displayedSrc ? (
              <img
                alt={alt}
                className="image-popover-full"
                decoding="sync"
                onDoubleClick={toggleZoom}
                onDragStart={(event) => event.preventDefault()}
                onError={() => failImage(displayedSrc || src)}
                onLoad={measureImage}
                onPointerCancel={onImagePointerUp}
                onPointerDown={onImagePointerDown}
                onPointerMove={onImagePointerMove}
                onPointerUp={onImagePointerUp}
                ref={imageRef}
                src={displayedSrc}
                style={imageStyle}
              />
            ) : null}
            {showThumb ? (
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
};
