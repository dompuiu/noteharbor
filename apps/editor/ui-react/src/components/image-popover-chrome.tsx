import type { ImagePanZoom } from "../lib/use-image-pan-zoom";
import NoteCounter from "./note-counter";
import type { ReactNode } from "react";

interface SidePickerProperties {
  availableSides: string[];
  onSelectSide?: (kind: string) => void;
  side: string | undefined;
}

interface ImagePopoverIdentityProperties {
  children: ReactNode;
  noteLabel: string;
  titleId: string;
}

const renderSidePicker = function renderSidePicker({
    availableSides,
    onSelectSide,
    side,
  }: SidePickerProperties) {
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
          const isAvailable = isSideAvailable(option.kind);

          let resolvedAriaDisabled, resolvedTitle;
          if (isAvailable) {
            resolvedAriaDisabled = undefined;
          } else {
            resolvedAriaDisabled = true;
          }

          if (isAvailable) {
            resolvedTitle = `Show the ${option.label.toLowerCase()} image`;
          } else {
            resolvedTitle = `No ${option.label.toLowerCase()} image for this note`;
          }
          return (
            <button
              aria-disabled={resolvedAriaDisabled}
              aria-pressed={side === option.kind}
              className="image-popover-side-button"
              key={option.kind}
              onClick={() => selectSide(option.kind)}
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
  renderZoomControls = function renderZoomControls(panZoom: ImagePanZoom) {
    const { actualSize, canZoomIn, canZoomOut, zoomed, zoomPercent } = panZoom;
    let resolvedAriaDisabled, content;

    if (actualSize.inert) {
      resolvedAriaDisabled = true;
    } else {
      resolvedAriaDisabled = undefined;
    }

    if (zoomPercent) {
      content = `${zoomPercent}%`;
    } else {
      content = "—";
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
            aria-disabled={resolvedAriaDisabled}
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
  }: ImagePopoverIdentityProperties) {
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
    collection: string;
    content: ReactNode;
    noteLabel: string;
    titleId: string;
  }) {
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
    content: ReactNode;
    counterPosition: number;
    counterTotal: number;
    onClose: () => void;
    onJump: (position: number) => void;
    zoomed: boolean;
  }) {
    return (
      <div className="image-popover-actions">
        {content}
        <NoteCounter
          countNoun="Image"
          jumpLabel="Image position"
          onJump={(position) => {
            if (position != undefined) {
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
  POPOVER_SIDES = [
    { kind: "front", label: "Front" },
    { kind: "back", label: "Back" },
  ],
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
  }: ImagePopoverChromeProperties) {
    let content, content2;

    if (side) {
      content = renderSidePicker({ availableSides, onSelectSide, side });
    } else {
      content = undefined;
    }

    if (hasSource) {
      content2 = renderZoomControls(panZoom);
    } else {
      content2 = undefined;
    }

    return (
      <>
        <span className="image-popover-announcer" id={statusId} role="status">
          {announcement}
        </span>
        <div className="image-popover-topbar">
          <ImagePopoverMeta
            collection={collection}
            content={content}
            noteLabel={noteLabel}
            titleId={titleId}
          />
          <ImagePopoverActions
            content={content2}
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
  announcement: string;
  availableSides: string[];
  collection: string;
  counterPosition: number;
  counterTotal: number;
  hasSource: boolean;
  noteLabel: string;
  onClose: () => void;
  onJump: (position: number) => void;
  onSelectSide?: (kind: string) => void;
  panZoom: ImagePanZoom;
  side: string | undefined;
  statusId: string;
  titleId: string;
}

export default imagePopoverChromeModule;
