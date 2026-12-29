/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-ternary, eslint/sort-imports, typescript/prefer-readonly-parameter-types, typescript/strict-boolean-expressions, unicorn/no-null -- Image popover composes zoom controls, pan/zoom stage, and keyboard rules for one layer. */
import { For, Show, createEffect, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import NoteCounter from "./note-counter";
import ModalBackdrop from "./modal-backdrop";
import reactiveModule from "../lib/reactive";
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

interface PopoverSide {
  readonly kind: string;
  readonly label: string;
}

const { createDomId } = reactiveModule,
  POPOVER_SIDES: readonly PopoverSide[] = [
    { kind: "front", label: "Front" },
    { kind: "back", label: "Back" },
  ],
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
    if (counterPosition !== 0 && counterTotal !== 0) {
      return `image ${counterPosition} of ${counterTotal}`;
    }
    return undefined;
  },
  popoverSideLabel = function popoverSideLabel(
    side: string | undefined,
  ): string | undefined {
    return (
      POPOVER_SIDES.find((option) => option.kind === side)?.label ?? undefined
    );
  },
  popoverAnnouncement = function popoverAnnouncement(options: {
    readonly availability: string | undefined;
    readonly collection: string;
    readonly noteLabel: string;
    readonly positionText: string | undefined;
    readonly sideLabel: string | undefined;
  }): string {
    return [
      options.noteLabel,
      options.collection,
      options.sideLabel,
      options.positionText,
      options.availability,
    ]
      .filter(Boolean)
      .join(", ");
  },
  preventImageDrag = function preventImageDrag(event: LockedDOMEvent): void {
    event.preventDefault();
  },
  popoverSideTitle = function popoverSideTitle(
    option: PopoverSide,
    isAvailable: boolean,
  ): string {
    if (isAvailable) {
      return `Show the ${option.label.toLowerCase()} image`;
    }
    return `No ${option.label.toLowerCase()} image for this note`;
  },
  resolveZoomContent = function resolveZoomContent(
    zoomPercent: number | undefined,
  ): string {
    if (
      zoomPercent !== undefined &&
      zoomPercent !== 0 &&
      !Number.isNaN(zoomPercent)
    ) {
      return `${zoomPercent}%`;
    }
    return "—";
  },
  ImagePopover = function ImagePopover(
    properties: ImagePopoverProperties,
  ): JSX.Element {
    const titleId = createDomId("image-popover-title"),
      statusId = createDomId("image-popover-status"),
      escapeHintId = createDomId("image-popover-escape"),
      overlayReference: LockedReferenceObject<LockedHTMLElement | null> = {
        current: null,
      },
      image = usePopoverImage({
        src: (): string | undefined => properties.src,
        thumb: (): string | undefined => properties.thumb,
      }),
      panZoom = useImagePanZoom({
        get displayedSrc(): string | undefined {
          return image.displayedSrc;
        },
        get fullLoaded(): boolean {
          return image.fullLoaded;
        },
        get hasImage(): boolean {
          return image.hasImage;
        },
        get noteKey(): number {
          return properties.noteKey;
        },
        overlayRef: overlayReference,
        get src(): string | undefined {
          return properties.src;
        },
        get thumb(): string | undefined {
          return properties.thumb;
        },
      }),
      collection = (): string => (properties.collectionName ?? "").trim(),
      announcement = (): string => {
        return popoverAnnouncement({
          availability: popoverAvailability(image),
          collection: collection(),
          noteLabel: properties.noteLabel,
          positionText: popoverPositionAnnouncement(
            properties.counterPosition,
            properties.counterTotal,
          ),
          sideLabel: popoverSideLabel(properties.side),
        });
      },
      availableSides = (): readonly string[] => properties.availableSides ?? [],
      selectSide = function selectSide(kind: string): void {
        if (
          kind === properties.side ||
          !availableSides().includes(kind) ||
          !properties.onSelectSide
        ) {
          return;
        }
        properties.onSelectSide(kind);
      },
      clickScrim = function clickScrim(): void {
        if (panZoom.zoomed) {
          panZoom.resetZoom();
          return;
        }
        properties.onClose();
      },
      handleImageError = function handleImageError(
        source: string | undefined,
      ): void {
        image.failImage(source);
      },
      displayedSource = (): string | undefined => image.displayedSrc,
      hasLoadedImage = (): boolean =>
        displayedSource() !== undefined && displayedSource() !== "",
      isShowLoading = (): boolean => image.hasImage && !image.fullLoaded;

    useImagePopoverKeys(() => {
      return {
        keyHeldRef: image.keyHeldRef,
        onClose: properties.onClose,
        onNext: properties.onNext,
        onPan: panZoom.panStep,
        onPreviewEnd: properties.onPreviewEnd,
        onPreviewStart: properties.onPreviewStart,
        onPrevious: properties.onPrevious,
        onResetZoom: panZoom.resetZoom,
        onZoomIn: panZoom.zoomIn,
        onZoomOut: panZoom.zoomOut,
        overlayRef: overlayReference,
        pageWithKey: image.pageWithKey,
        pannable: panZoom.pannable,
        zoomed: panZoom.zoomed,
      };
    });

    onSettled((): void => {
      overlayReference.current?.focus({ preventScroll: true });
    });

    createEffect(
      () => image.hasImage,
      (hasImage) => {
        if (hasImage) {
          return;
        }
        const overlay = overlayReference.current;
        if (!overlay) {
          return;
        }
        if (
          !(document.activeElement instanceof Node) ||
          !overlay.contains(document.activeElement)
        ) {
          overlay.focus({ preventScroll: true });
        }
        return;
      },
    );

    return (
      <ModalBackdrop
        ariaDescribedBy={`${escapeHintId} ${statusId}`}
        ariaLabelledBy={titleId}
        backdropClassName="image-popover-overlay"
        onBackdropClick={clickScrim}
        panelClassName="image-popover-content"
        panelRef={(element: LockedHTMLElement | null): void => {
          overlayReference.current = element;
        }}
      >
        <span class="image-popover-announcer" id={escapeHintId}>
          Escape returns a zoomed image to Fit, then closes the preview.
        </span>
        <span class="image-popover-announcer" id={statusId} role="status">
          {announcement()}
        </span>
        <div class="image-popover-topbar">
          <div class="image-popover-meta">
            <div class="image-popover-identity">
              <h2 class="image-popover-note-label" id={titleId}>
                {properties.noteLabel}
              </h2>
              <Show
                when={properties.side !== undefined && properties.side !== ""}
              >
                <div
                  aria-label="Image side"
                  class="image-popover-sides"
                  role="group"
                >
                  <For each={POPOVER_SIDES}>
                    {(option) => {
                      const isAvailable = (): boolean =>
                          availableSides().includes(option.kind),
                        isPressed = (): boolean =>
                          properties.side === option.kind;
                      return (
                        <button
                          aria-disabled={
                            isAvailable() ? undefined : ("true" as const)
                          }
                          aria-pressed={isPressed() ? "true" : "false"}
                          class="image-popover-side-button"
                          onClick={(): void => {
                            selectSide(option.kind);
                          }}
                          title={popoverSideTitle(option, isAvailable())}
                          type="button"
                        >
                          {option.label}
                        </button>
                      );
                    }}
                  </For>
                </div>
              </Show>
            </div>
            <Show when={collection().length > 0}>
              <p class="image-popover-collection-name">{collection()}</p>
            </Show>
          </div>
          <div class="image-popover-actions">
            <Show when={image.hasSource}>
              <div
                aria-label="Image zoom"
                class="image-popover-zoom"
                role="group"
              >
                <div class="image-popover-zoom-segments">
                  <button
                    aria-pressed={panZoom.zoomed ? "false" : "true"}
                    class="image-popover-zoom-button"
                    onClick={panZoom.resetZoom}
                    title="Fit the image to the plate"
                    type="button"
                  >
                    Fit
                  </button>
                  <button
                    aria-disabled={
                      panZoom.actualSize.inert ? ("true" as const) : undefined
                    }
                    aria-pressed={panZoom.actualSize.pressed ? "true" : "false"}
                    class="image-popover-zoom-button"
                    onClick={(): void => {
                      if (!panZoom.actualSize.inert) {
                        panZoom.zoomTo(1);
                      }
                    }}
                    title={panZoom.actualSize.title}
                    type="button"
                  >
                    1:1
                  </button>
                </div>
                <div class="image-popover-zoom-stepper">
                  <button
                    aria-label="Zoom out"
                    class="image-popover-zoom-button image-popover-zoom-step"
                    disabled={!panZoom.canZoomOut}
                    onClick={panZoom.zoomOut}
                    title="Zoom out (-)"
                    type="button"
                  >
                    &minus;
                  </button>
                  <output
                    aria-label="Zoom level"
                    aria-live="polite"
                    class="image-popover-zoom-level"
                    title="Current zoom level"
                  >
                    {resolveZoomContent(panZoom.zoomPercent)}
                  </output>
                  <button
                    aria-label="Zoom in"
                    class="image-popover-zoom-button image-popover-zoom-step"
                    disabled={!panZoom.canZoomIn}
                    onClick={panZoom.zoomIn}
                    title="Zoom in (+)"
                    type="button"
                  >
                    +
                  </button>
                </div>
              </div>
            </Show>
            <NoteCounter
              countNoun="Image"
              jumpLabel="Image position"
              onJump={(position: number | undefined): void => {
                if (position !== undefined) {
                  properties.onJump(position);
                }
              }}
              position={properties.counterPosition}
              showArrows={false}
              total={properties.counterTotal}
              valueRole="spinbutton"
              variant="dark"
            />
            <button
              aria-label="Close preview"
              class="button image-popover-close"
              data-shortcut={panZoom.zoomed ? "Esc ×2" : "Esc"}
              onClick={(): void => {
                properties.onClose();
              }}
              title="Close preview (Esc twice when zoomed)"
              type="button"
            >
              Close
            </button>
          </div>
        </div>
        <div class="image-popover-stage">
          <button
            aria-label="Show previous image"
            class="arrow-button image-popover-arrow"
            disabled={!properties.canGoPrevious}
            onClick={(): void => {
              properties.onPrevious();
            }}
            type="button"
          >
            <span aria-hidden="true">&larr;</span>
          </button>
          <div
            class={panZoom.imageWrapClassName}
            ref={(element: LockedHTMLDivElement | null): void => {
              panZoom.imageWrapRef.current = element;
            }}
            style={panZoom.getImageWrapStyle()}
          >
            <div class="image-popover-image-clip">
              <Show
                when={image.hasImage}
                fallback={
                  <div class="image-popover-empty-state">
                    <Show
                      when={image.imageFailed}
                      fallback={
                        <>
                          <p class="eyebrow">No preview</p>
                          <p>{properties.placeholderText}</p>
                        </>
                      }
                    >
                      <p class="eyebrow">Image unavailable</p>
                      <p>This image file could not be loaded.</p>
                      <Show when={Boolean(image.fileName)}>
                        <p class="image-popover-empty-file">{image.fileName}</p>
                      </Show>
                    </Show>
                    <Show when={properties.onEdit !== undefined}>
                      <button
                        class="icon-link"
                        onClick={(): void => {
                          properties.onEdit?.();
                        }}
                        type="button"
                      >
                        Edit note
                      </button>
                    </Show>
                  </div>
                }
              >
                <Show when={hasLoadedImage()}>
                  <img
                    alt={properties.alt}
                    class="image-popover-full"
                    decoding="async"
                    onDblClick={panZoom.toggleZoom}
                    onDragStart={preventImageDrag}
                    onError={(): void => {
                      handleImageError(displayedSource() ?? properties.src);
                    }}
                    onLoad={panZoom.measureImage}
                    onPointerCancel={panZoom.onImagePointerUp}
                    onPointerDown={panZoom.onImagePointerDown}
                    onPointerMove={panZoom.onImagePointerMove}
                    onPointerUp={panZoom.onImagePointerUp}
                    ref={(element: LockedHTMLImageElement | null): void => {
                      panZoom.imageRef.current = element;
                    }}
                    src={displayedSource()}
                    style={panZoom.getImageStyle()}
                  />
                </Show>
                <Show when={panZoom.showThumb}>
                  <img
                    alt=""
                    aria-hidden="true"
                    class="image-popover-thumb"
                    onError={(): void => {
                      handleImageError(properties.thumb);
                    }}
                    src={properties.thumb ?? undefined}
                  />
                </Show>
              </Show>
            </div>
          </div>
          <Show when={isShowLoading()}>
            <span aria-hidden="true" class="image-loading-spinner" />
          </Show>
          <button
            aria-label="Show next image"
            class="arrow-button image-popover-arrow"
            disabled={!properties.canGoNext}
            onClick={(): void => {
              properties.onNext();
            }}
            type="button"
          >
            <span aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </ModalBackdrop>
    );
  };

export default ImagePopover;
