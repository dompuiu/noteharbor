import type { ImagePanZoom } from "../lib/use-image-pan-zoom";
import type { JSX } from "react";
import NoteCounter from "./note-counter";

interface SidePickerProperties {
  readonly availableSides: readonly string[];
  readonly onSelectSide?: (kind: string) => void;
  readonly side: string | undefined;
}

interface ImagePopoverIdentityProperties {
  readonly children: LockedReactNode;
  readonly noteLabel: string;
  readonly titleId: string;
}

interface PopoverSide {
  readonly kind: string;
  readonly label: string;
}

type ZoomControlsPanZoom = Readonly<
  Pick<
    ImagePanZoom,
    | "actualSize"
    | "canZoomIn"
    | "canZoomOut"
    | "resetZoom"
    | "zoomIn"
    | "zoomOut"
    | "zoomPercent"
    | "zoomTo"
    | "zoomed"
  >
>;

const POPOVER_SIDES: readonly PopoverSide[] = [
    { kind: "front", label: "Front" },
    { kind: "back", label: "Back" },
  ],
  popoverSideTitle = function popoverSideTitle(
    option: PopoverSide,
    isAvailable: boolean,
  ): string {
    if (isAvailable) {
      return `Show the ${option.label.toLowerCase()} image`;
    }
    return `No ${option.label.toLowerCase()} image for this note`;
  },
  renderSidePicker = function renderSidePicker({
    availableSides,
    onSelectSide,
    side,
  }: SidePickerProperties): JSX.Element | undefined {
    if (side === undefined || side === "") {
      return undefined;
    }

    const isSideAvailable = function isSideAvailable(kind: string): boolean {
        return availableSides.includes(kind);
      },
      // A side with no image keeps its toggle visible but inert: `aria-disabled`
      // Rather than `disabled` so the pressed state stays readable to assistive
      // Tech. The caller owns how the switch moves through its sequence.
      selectSide = function selectSide(kind: string): void {
        if (kind === side || !isSideAvailable(kind) || !onSelectSide) {
          return;
        }

        onSelectSide(kind);
      };

    return (
      <div aria-label="Image side" className="image-popover-sides" role="group">
        {POPOVER_SIDES.map((option) => {
          const isAvailable = isSideAvailable(option.kind),
            resolvedTitle = popoverSideTitle(option, isAvailable);
          return (
            <button
              aria-disabled={!isAvailable || undefined}
              aria-pressed={side === option.kind}
              className="image-popover-side-button"
              key={option.kind}
              onClick={() => {
                selectSide(option.kind);
              }}
              title={resolvedTitle}
              type="button"
            >
              {option.label}
            </button>
          );
        })}
      </div>
    );
  },
  renderZoomControls = function renderZoomControls(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    const { actualSize, canZoomIn, canZoomOut, zoomed, zoomPercent } = panZoom;
    let content = "—";
    if (zoomPercent) {
      content = `${zoomPercent}%`;
    }
    return (
      <div aria-label="Image zoom" className="image-popover-zoom" role="group">
        <div className="image-popover-zoom-segments">
          <button
            aria-pressed={!zoomed}
            className="image-popover-zoom-button"
            onClick={panZoom.resetZoom}
            title="Fit the image to the plate"
            type="button"
          >
            Fit
          </button>
          <button
            aria-disabled={actualSize.inert || undefined}
            aria-pressed={actualSize.pressed}
            className="image-popover-zoom-button"
            onClick={() => {
              if (actualSize.inert) {
                return;
              }

              panZoom.zoomTo(1);
            }}
            title={actualSize.title}
            type="button"
          >
            1:1
          </button>
        </div>
        <div className="image-popover-zoom-stepper">
          <button
            aria-label="Zoom out"
            className="image-popover-zoom-button image-popover-zoom-step"
            disabled={!canZoomOut}
            onClick={panZoom.zoomOut}
            title="Zoom out (-)"
            type="button"
          >
            &minus;
          </button>
          {/* With no measurable scale the readout prints the table's
                    muted em dash: the pressed segment already says Fit, so
                    the readout must not echo the same word beside it. */}
          <output
            aria-label="Zoom level"
            aria-live="polite"
            className="image-popover-zoom-level"
            title="Current zoom level"
          >
            {content}
          </output>
          <button
            aria-label="Zoom in"
            className="image-popover-zoom-button image-popover-zoom-step"
            disabled={!canZoomIn}
            onClick={panZoom.zoomIn}
            title="Zoom in (+)"
            type="button"
          >
            +
          </button>
        </div>
      </div>
    );
  },
  renderOptionalZoomControls = function renderOptionalZoomControls(
    panZoom: ZoomControlsPanZoom,
    hasSource: boolean,
  ): JSX.Element | undefined {
    if (!hasSource) {
      return undefined;
    }
    return renderZoomControls(panZoom);
  },
  dataShortcutLabel = function dataShortcutLabel(isZoomed: boolean): string {
    if (isZoomed) {
      return "Esc ×2";
    }

    return "Esc";
  },
  ImagePopoverIdentity = function ImagePopoverIdentity({
    children,
    noteLabel,
    titleId,
  }: ImagePopoverIdentityProperties): JSX.Element {
    return (
      <div className="image-popover-identity">
        <h2 className="image-popover-note-label" id={titleId}>
          {noteLabel}
        </h2>
        {children}
      </div>
    );
  },
  ImagePopoverMeta = function ImagePopoverMeta({
    collection,
    content,
    noteLabel,
    titleId,
  }: {
    readonly collection: string;
    readonly content: LockedReactNode;
    readonly noteLabel: string;
    readonly titleId: string;
  }): JSX.Element {
    return (
      <div className="image-popover-meta">
        <ImagePopoverIdentity noteLabel={noteLabel} titleId={titleId}>
          {content}
        </ImagePopoverIdentity>
        {Boolean(collection) && (
          <p className="image-popover-collection-name">{collection}</p>
        )}
      </div>
    );
  },
  ImagePopoverActions = function ImagePopoverActions({
    content,
    counterPosition,
    counterTotal,
    onClose,
    onJump,
    zoomed,
  }: {
    readonly content: LockedReactNode;
    readonly counterPosition: number;
    readonly counterTotal: number;
    readonly onClose: () => void;
    readonly onJump: (position: number) => void;
    readonly zoomed: boolean;
  }): JSX.Element {
    return (
      <div className="image-popover-actions">
        {content}
        <NoteCounter
          countNoun="Image"
          jumpLabel="Image position"
          onJump={(position) => {
            if (position !== undefined) {
              onJump(position);
            }
          }}
          position={counterPosition}
          showArrows={false}
          total={counterTotal}
          valueRole="spinbutton"
          variant="dark"
        />
        <button
          aria-label="Close preview"
          className="button image-popover-close"
          data-shortcut={dataShortcutLabel(zoomed)}
          onClick={onClose}
          title="Close preview (Esc twice when zoomed)"
          type="button"
        >
          Close
        </button>
      </div>
    );
  },
  ImagePopoverChrome = function ImagePopoverChrome({
    announcement,
    availableSides,
    collection,
    counterPosition,
    counterTotal,
    hasSource,
    noteLabel,
    onClose,
    onJump,
    onSelectSide,
    panZoom,
    side,
    statusId,
    titleId,
  }: ImagePopoverChromeProperties): JSX.Element {
    return (
      <>
        <span className="image-popover-announcer" id={statusId} role="status">
          {announcement}
        </span>
        <div className="image-popover-topbar">
          <ImagePopoverMeta
            collection={collection}
            content={renderSidePicker({ availableSides, onSelectSide, side })}
            noteLabel={noteLabel}
            titleId={titleId}
          />
          <ImagePopoverActions
            content={renderOptionalZoomControls(panZoom, hasSource)}
            counterPosition={counterPosition}
            counterTotal={counterTotal}
            onClose={onClose}
            onJump={onJump}
            zoomed={panZoom.zoomed}
          />
        </div>
      </>
    );
  },
  imagePopoverChromeModule = {
    ImagePopoverChrome,
    POPOVER_SIDES,
  };

interface ImagePopoverChromeProperties {
  readonly announcement: string;
  readonly availableSides: readonly string[];
  readonly collection: string;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly hasSource: boolean;
  readonly noteLabel: string;
  readonly onClose: () => void;
  readonly onJump: (position: number) => void;
  readonly onSelectSide?: (kind: string) => void;
  readonly panZoom: ZoomControlsPanZoom;
  readonly side: string | undefined;
  readonly statusId: string;
  readonly titleId: string;
}

export default imagePopoverChromeModule;
