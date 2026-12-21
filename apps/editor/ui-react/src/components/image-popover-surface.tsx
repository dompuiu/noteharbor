import type { ImagePanZoom } from "../lib/use-image-pan-zoom";
import type { PopoverImage } from "../lib/use-popover-image";

interface ImagePopoverSurfaceProperties {
  alt: string;
  canGoNext: boolean;
  canGoPrevious: boolean;
  image: PopoverImage;
  onEdit?: () => void;
  onNext: () => void;
  onPrevious: () => void;
  panZoom: ImagePanZoom;
  placeholderText?: string;
  src: string | undefined;
  thumb: string | undefined;
}

const ImagePopoverSurface = function ImagePopoverSurface({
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
}: ImagePopoverSurfaceProperties) {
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

  let content;
  if (hasImage) {
    content = (
      <>
        {displayedSrc && (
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
        )}
        {Boolean(showThumb) && (
          <img
            alt=""
            aria-hidden="true"
            className="image-popover-thumb"
            onError={() => failImage(thumb)}
            src={thumb ?? undefined}
          />
        )}
      </>
    );
  } else {
    let content2;
    if (image.imageFailed) {
      content2 = (
        <>
          <p className="eyebrow">Image unavailable</p>
          <p>This image file could not be loaded.</p>
          {Boolean(fileName) && (
            <p className="image-popover-empty-file">{fileName}</p>
          )}
        </>
      );
    } else {
      content2 = (
        <>
          <p className="eyebrow">No preview</p>
          <p>{placeholderText}</p>
        </>
      );
    }
    content = (
      <div className="image-popover-empty-state">
        {content2}
        {Boolean(onEdit) && (
          <button className="icon-link" onClick={onEdit} type="button">
            Edit note
          </button>
        )}
      </div>
    );
  }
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
        {content}
      </div>

      {Boolean(hasImage && !fullLoaded) && (
        <span aria-hidden="true" className="image-loading-spinner" />
      )}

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

export default ImagePopoverSurface;
