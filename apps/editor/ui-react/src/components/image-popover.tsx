import { type JSX, useId, useLayoutEffect, useRef } from "react";
import ImagePopoverSurface from "./image-popover-surface";
import ModalBackdrop from "./modal-backdrop";
import imagePopoverChromeModule from "./image-popover-chrome";
import useImagePanZoom from "../lib/use-image-pan-zoom";
import useImagePopoverKeys from "../lib/use-image-popover-keys";
import usePopoverImage from "../lib/use-popover-image";

interface ImagePopoverProperties {
  readonly alt: string;
  readonly availableSides?: readonly string[];
  readonly canGoNext: boolean;
  readonly canGoPrevious: boolean;
  readonly collectionName?: string;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly noteKey: number;
  readonly noteLabel: string;
  readonly onClose: () => void;
  readonly onEdit?: () => void;
  readonly onJump: (position: number) => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly onSelectSide?: (kind: string) => void;
  readonly placeholderText?: string;
  readonly side?: string;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

const { ImagePopoverChrome, POPOVER_SIDES } = imagePopoverChromeModule,
  popoverAvailability = function popoverAvailability(image: {
    readonly hasSource: boolean;
    readonly imageFailed: boolean;
  }): string | undefined {
    if (image.imageFailed) {
      return "image unavailable";
    }

    if (image.hasSource) {
      return undefined;
    }
    return "no image";
  },
  popoverPositionAnnouncement = function popoverPositionAnnouncement(
    counterPosition: number,
    counterTotal: number,
  ): string | undefined {
    if (counterPosition && counterTotal) {
      return `image ${counterPosition} of ${counterTotal}`;
    }
    return undefined;
  },
  popoverSideLabel = function popoverSideLabel(
    side: string | undefined,
  ): string | undefined {
    return (
      POPOVER_SIDES.find(
        (option: { readonly kind: string }) => option.kind === side,
      )?.label ?? undefined
    );
  },
  popoverAnnouncement = function popoverAnnouncement({
    availability,
    collection,
    noteLabel,
    positionText,
    sideLabel,
  }: {
    readonly availability: string | undefined;
    readonly collection: string;
    readonly noteLabel: string;
    readonly positionText: string | undefined;
    readonly sideLabel: string | undefined;
  }): string {
    return [noteLabel, collection, sideLabel, positionText, availability]
      .filter(Boolean)
      .join(", ");
  },
  clickPopoverScrim = function clickPopoverScrim(
    panZoom: { readonly resetZoom: () => void; readonly zoomed: boolean },
    onClose: () => void,
  ): void {
    if (panZoom.zoomed) {
      panZoom.resetZoom();
      return;
    }

    onClose();
  },
  ImagePopover = function ImagePopover({
    alt,
    availableSides = [],
    canGoNext,
    canGoPrevious,
    collectionName = "",
    counterPosition,
    counterTotal,
    noteKey,
    noteLabel,
    onClose,
    onEdit,
    onJump,
    onNext,
    onPrevious,
    onPreviewEnd,
    onPreviewStart,
    onSelectSide,
    placeholderText,
    side,
    src,
    thumb,
  }: ImagePopoverProperties): JSX.Element {
    const titleId = useId(),
      statusId = useId(),
      escapeHintId = useId(),
      overlayReference = useRef<HTMLDivElement | null>(null),
      image = usePopoverImage({ src, thumb }),
      panZoom = useImagePanZoom({
        displayedSrc: image.displayedSrc,
        fullLoaded: image.fullLoaded,
        hasImage: image.hasImage,
        noteKey,
        overlayRef: overlayReference,
        src,
        thumb,
      }),
      collection = collectionName.trim(),
      sideLabel = popoverSideLabel(side),
      positionText = popoverPositionAnnouncement(counterPosition, counterTotal),
      availability = popoverAvailability(image),
      announcement = popoverAnnouncement({
        availability,
        collection,
        noteLabel,
        positionText,
        sideLabel,
      });

    useImagePopoverKeys({
      keyHeldRef: image.keyHeldRef,
      onClose,
      onNext,
      onPan: panZoom.panStep,
      onPreviewEnd,
      onPreviewStart,
      onPrevious,
      onResetZoom: panZoom.resetZoom,
      onZoomIn: panZoom.zoomIn,
      onZoomOut: panZoom.zoomOut,
      overlayRef: overlayReference,
      pageWithKey: image.pageWithKey,
      pannable: panZoom.pannable,
      zoomed: panZoom.zoomed,
    });

    // The popover is the nested dialog: focus moves into it on open, and the
    // Slideshow behind it is inert (see the panel in Slideshow).
    useLayoutEffect(() => {
      overlayReference.current?.focus({ preventScroll: true });
    }, []);

    // Paging onto a side with no image removes the zoom cluster. If one of its
    // Buttons held focus, the dialog would be left with focus on <body>: pull it
    // Back to the overlay instead. Controls that survive the switch keep focus.
    useLayoutEffect(() => {
      const overlay = overlayReference.current;

      if (image.hasImage || !overlay) {
        return;
      }

      {
        const active = document.activeElement;

        if (!(active instanceof Node) || !overlay.contains(active)) {
          overlay.focus({ preventScroll: true });
        }
      }
    }, [image.hasImage]);

    return (
      <ModalBackdrop
        ariaDescribedBy={`${escapeHintId} ${statusId}`}
        ariaLabelledBy={titleId}
        backdropClassName="image-popover-overlay"
        onBackdropClick={() => {
          clickPopoverScrim(panZoom, onClose);
        }}
        panelClassName="image-popover-content"
        panelRef={overlayReference}
      >
        {/* The first Escape only steps back to Fit. The Close title says so once
      the button takes focus; the dialog carries the rule from the moment it
      opens, so a screen reader hears it before the zoom is touched. */}
        <span className="image-popover-announcer" id={escapeHintId}>
          Escape returns a zoomed image to Fit, then closes the preview.
        </span>
        <ImagePopoverChrome
          announcement={announcement}
          availableSides={availableSides}
          collection={collection}
          counterPosition={counterPosition}
          counterTotal={counterTotal}
          hasSource={image.hasSource}
          noteLabel={noteLabel}
          onClose={onClose}
          onJump={onJump}
          onSelectSide={onSelectSide}
          panZoom={panZoom}
          side={side}
          statusId={statusId}
          titleId={titleId}
        />
        <ImagePopoverSurface
          alt={alt}
          canGoNext={canGoNext}
          canGoPrevious={canGoPrevious}
          image={image}
          onEdit={onEdit}
          onNext={onNext}
          onPrevious={onPrevious}
          panZoom={{
            ...panZoom,
            getImageStyle: () => panZoom.imageStyle,
            getImageWrapStyle: () => panZoom.imageWrapStyle,
          }}
          placeholderText={placeholderText}
          src={src}
          thumb={thumb}
        />
      </ModalBackdrop>
    );
  };

export default ImagePopover;
