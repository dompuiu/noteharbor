import type ImagePopoverChromeTypes from "./image-popover-chrome-types";
import type { JSX } from "react";

type PopoverSide = ImagePopoverChromeTypes["PopoverSide"];
type SidePickerProperties = ImagePopoverChromeTypes["SidePickerProperties"];
type ZoomControlsPanZoom = ImagePopoverChromeTypes["ZoomControlsPanZoom"];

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
  imagePopoverChromeControlsModule = {
    POPOVER_SIDES,
    renderOptionalZoomControls,
    renderSidePicker,
  };

export default imagePopoverChromeControlsModule;
