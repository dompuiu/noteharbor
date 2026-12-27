"use no memo";

import type {
  CSSProperties,
  ComponentProps,
  ImgHTMLAttributes,
  JSX,
} from "react";
import ImageEmptyState from "./image-popover-empty-state";
import type { ImagePanZoom } from "../lib/use-image-pan-zoom";
import type { PopoverImage } from "../lib/use-popover-image";

type FullImageEventAttributes = Pick<
  ImgHTMLAttributes<HTMLImageElement>,
  | "onDoubleClick"
  | "onError"
  | "onLoad"
  | "onPointerCancel"
  | "onPointerDown"
  | "onPointerMove"
  | "onPointerUp"
>;

type FullImageAttributes = FullImageEventAttributes & {
  readonly onDragStart: (event: LockedDOMEvent) => void;
};

type ImagePopoverPanZoom = Omit<
  ImagePanZoom,
  "imageStyle" | "imageWrapStyle"
> & {
  readonly getImageStyle: () => Readonly<CSSProperties> | undefined;
  readonly getImageWrapStyle: () => Readonly<CSSProperties> | undefined;
};

interface ImagePopoverSurfaceProperties {
  readonly alt: string;
  readonly canGoNext: boolean;
  readonly canGoPrevious: boolean;
  readonly image: PopoverImage;
  readonly onEdit?: () => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly panZoom: ImagePopoverPanZoom;
  readonly placeholderText?: string;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

const preventImageDrag = function preventImageDrag(
    event: LockedDOMEvent,
  ): void {
    event.preventDefault();
  },
  FULL_IMAGE_STATIC_ATTRIBUTES = {
    onDragStart: preventImageDrag,
  } as const,
  createImageErrorHandler = function createImageErrorHandler(
    failImage: (source: string | undefined) => void,
    source: string | undefined,
  ): () => void {
    return function handleImageError(): void {
      failImage(source);
    };
  },
  createImageReferenceSetter = function createImageReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLImageElement | null>,
  ): (element: LockedHTMLImageElement | null) => void {
    return function setImageElement(
      element: LockedHTMLImageElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  createWrapReferenceSetter = function createWrapReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return function setImageWrapElement(
      element: LockedHTMLDivElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  createFullImageEventAttributes = function createFullImageEventAttributes(
    properties: ImagePopoverSurfaceProperties,
    displayedSource: string,
  ): FullImageEventAttributes {
    const { image, panZoom } = properties;
    return {
      onDoubleClick: panZoom.toggleZoom,
      onError: createImageErrorHandler(
        image.failImage,
        displayedSource || properties.src,
      ),
      onLoad: panZoom.measureImage,
      onPointerCancel: panZoom.onImagePointerUp,
      onPointerDown: panZoom.onImagePointerDown,
      onPointerMove: panZoom.onImagePointerMove,
      onPointerUp: panZoom.onImagePointerUp,
    };
  },
  createFullImageAttributes = function createFullImageAttributes(
    properties: ImagePopoverSurfaceProperties,
    displayedSource: string,
  ): FullImageAttributes {
    return {
      ...FULL_IMAGE_STATIC_ATTRIBUTES,
      ...createFullImageEventAttributes(properties, displayedSource),
    };
  },
  PopoverThumbImage = function PopoverThumbImage(
    properties: ImagePopoverSurfaceProperties,
  ): JSX.Element | undefined {
    if (!properties.panZoom.showThumb) {
      return undefined;
    }
    return (
      <img
        alt=""
        aria-hidden="true"
        className="image-popover-thumb"
        onError={createImageErrorHandler(
          properties.image.failImage,
          properties.thumb,
        )}
        src={properties.thumb ?? undefined}
      />
    );
  },
  buildEmptyStateProperties = function buildEmptyStateProperties(
    properties: ImagePopoverSurfaceProperties,
  ): ComponentProps<typeof ImageEmptyState> {
    return {
      fileName: properties.image.fileName,
      imageFailed: properties.image.imageFailed,
      onEdit: properties.onEdit,
      placeholderText: properties.placeholderText,
    };
  },
  renderPopoverFullImage = function renderPopoverFullImage(
    properties: ImagePopoverSurfaceProperties,
    displayedSource: string,
  ): JSX.Element {
    return (
      <img
        alt={properties.alt}
        className="image-popover-full"
        decoding="async"
        {...createFullImageAttributes(properties, displayedSource)}
        ref={createImageReferenceSetter(properties.panZoom.imageRef)}
        src={displayedSource}
        style={properties.panZoom.getImageStyle()}
      />
    );
  },
  ImageLoadedContent = function ImageLoadedContent(
    properties: ImagePopoverSurfaceProperties,
  ): JSX.Element {
    const { displayedSrc } = properties.image;
    if (displayedSrc === undefined || displayedSrc === "") {
      return <PopoverThumbImage {...properties} />;
    }
    return (
      <>
        {renderPopoverFullImage(properties, displayedSrc)}
        <PopoverThumbImage {...properties} />
      </>
    );
  },
  ImageSurfaceContent = function ImageSurfaceContent(
    properties: ImagePopoverSurfaceProperties,
  ): JSX.Element {
    if (!properties.image.hasImage) {
      return <ImageEmptyState {...buildEmptyStateProperties(properties)} />;
    }
    return <ImageLoadedContent {...properties} />;
  },
  ImagePreviousButton = function ImagePreviousButton({
    disabled,
    onClick,
  }: {
    readonly disabled: boolean;
    readonly onClick: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Show previous image"
        className="arrow-button image-popover-arrow"
        disabled={disabled}
        onClick={onClick}
        type="button"
      >
        <span aria-hidden="true">&larr;</span>
      </button>
    );
  },
  ImageNextButton = function ImageNextButton({
    disabled,
    onClick,
  }: {
    readonly disabled: boolean;
    readonly onClick: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Show next image"
        className="arrow-button image-popover-arrow"
        disabled={disabled}
        onClick={onClick}
        type="button"
      >
        <span aria-hidden="true">&rarr;</span>
      </button>
    );
  },
  ImageStageFrame = function ImageStageFrame({
    children,
    properties,
  }: {
    readonly children: LockedReactNode;
    readonly properties: ImagePopoverSurfaceProperties;
  }): JSX.Element {
    return (
      <div
        className={properties.panZoom.imageWrapClassName}
        ref={createWrapReferenceSetter(properties.panZoom.imageWrapRef)}
        style={properties.panZoom.getImageWrapStyle()}
      >
        <div className="image-popover-image-clip">{children}</div>
      </div>
    );
  },
  ImageLoadingSpinner = function ImageLoadingSpinner(): JSX.Element {
    return <span aria-hidden="true" className="image-loading-spinner" />;
  },
  shouldShowImageLoading = function shouldShowImageLoading(
    properties: ImagePopoverSurfaceProperties,
  ): boolean {
    return properties.image.hasImage && !properties.image.fullLoaded;
  },
  ImageStageBody = function ImageStageBody(
    properties: ImagePopoverSurfaceProperties,
  ): JSX.Element {
    return (
      <>
        <ImagePreviousButton
          disabled={!properties.canGoPrevious}
          onClick={properties.onPrevious}
        />
        <ImageStageFrame properties={properties}>
          <ImageSurfaceContent {...properties} />
        </ImageStageFrame>
        {shouldShowImageLoading(properties) && <ImageLoadingSpinner />}
        <ImageNextButton
          disabled={!properties.canGoNext}
          onClick={properties.onNext}
        />
      </>
    );
  },
  ImagePopoverSurface = function ImagePopoverSurface(
    properties: ImagePopoverSurfaceProperties,
  ): JSX.Element {
    return (
      <div className="image-popover-stage">
        <ImageStageBody {...properties} />
      </div>
    );
  };

export default ImagePopoverSurface;
