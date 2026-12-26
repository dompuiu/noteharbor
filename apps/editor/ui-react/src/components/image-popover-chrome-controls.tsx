"use no memo";

import type ImagePopoverChromeTypes from "./image-popover-chrome-types";
import type { JSX } from "react";

type PopoverSide = ImagePopoverChromeTypes["PopoverSide"];
type SidePickerProperties = ImagePopoverChromeTypes["SidePickerProperties"];
type ZoomControlsPanZoom = ImagePopoverChromeTypes["ZoomControlsPanZoom"];

interface ImageSideButtonProperties {
  readonly isAvailable: boolean;
  readonly isPressed: boolean;
  readonly label: string;
  readonly onSelect: () => void;
  readonly option: PopoverSide;
}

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
  selectPopoverSide = function selectPopoverSide(
    kind: string,
    properties: SidePickerProperties,
  ): void {
    if (
      kind === properties.side ||
      !properties.availableSides.includes(kind) ||
      !properties.onSelectSide
    ) {
      return;
    }
    properties.onSelectSide(kind);
  },
  ImageSideButton = function ImageSideButton(
    properties: ImageSideButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-disabled={!properties.isAvailable || undefined}
        aria-pressed={properties.isPressed}
        className="image-popover-side-button"
        onClick={properties.onSelect}
        title={popoverSideTitle(properties.option, properties.isAvailable)}
        type="button"
      >
        {properties.option.label}
      </button>
    );
  },
  collectPopoverSideButtons = function collectPopoverSideButtons(
    properties: SidePickerProperties,
  ): readonly JSX.Element[] {
    return POPOVER_SIDES.map((option) => {
      const isAvailable = properties.availableSides.includes(option.kind),
        returnValue = (
          <ImageSideButton
            isAvailable={isAvailable}
            isPressed={properties.side === option.kind}
            key={option.kind}
            label={option.label}
            onSelect={() => {
              selectPopoverSide(option.kind, properties);
            }}
            option={option}
          />
        );
      return returnValue;
    });
  },
  // A side with no image keeps its toggle visible but inert: `aria-disabled`
  // Rather than `disabled` so the pressed state stays readable to assistive
  // Tech. The caller owns how the switch moves through its sequence.
  renderSidePicker = function renderSidePicker(
    properties: SidePickerProperties,
  ): JSX.Element | undefined {
    if (properties.side === undefined || properties.side === "") {
      return undefined;
    }
    return (
      <div aria-label="Image side" className="image-popover-sides" role="group">
        {collectPopoverSideButtons(properties)}
      </div>
    );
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
  ImageZoomFitButton = function ImageZoomFitButton(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    return (
      <button
        aria-pressed={!panZoom.zoomed}
        className="image-popover-zoom-button"
        onClick={panZoom.resetZoom}
        title="Fit the image to the plate"
        type="button"
      >
        Fit
      </button>
    );
  },
  zoomToActualSize = function zoomToActualSize(
    panZoom: ZoomControlsPanZoom,
  ): void {
    if (panZoom.actualSize.inert) {
      return;
    }
    panZoom.zoomTo(1);
  },
  ImageZoomActualSizeButton = function ImageZoomActualSizeButton(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    return (
      <button
        aria-disabled={panZoom.actualSize.inert || undefined}
        aria-pressed={panZoom.actualSize.pressed}
        className="image-popover-zoom-button"
        onClick={() => {
          zoomToActualSize(panZoom);
        }}
        title={panZoom.actualSize.title}
        type="button"
      >
        1:1
      </button>
    );
  },
  ImageZoomSegments = function ImageZoomSegments(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    return (
      <div className="image-popover-zoom-segments">
        <ImageZoomFitButton {...panZoom} />
        <ImageZoomActualSizeButton {...panZoom} />
      </div>
    );
  },
  ImageZoomOutButton = function ImageZoomOutButton(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    return (
      <button
        aria-label="Zoom out"
        className="image-popover-zoom-button image-popover-zoom-step"
        disabled={!panZoom.canZoomOut}
        onClick={panZoom.zoomOut}
        title="Zoom out (-)"
        type="button"
      >
        &minus;
      </button>
    );
  },
  // With no measurable scale the readout prints the table's muted em dash: the
  // Pressed segment already says Fit, so the readout must not echo the same
  // Word beside it.
  ImageZoomReadout = function ImageZoomReadout({
    zoomPercent,
  }: {
    readonly zoomPercent: number | undefined;
  }): JSX.Element {
    return (
      <output
        aria-label="Zoom level"
        aria-live="polite"
        className="image-popover-zoom-level"
        title="Current zoom level"
      >
        {resolveZoomContent(zoomPercent)}
      </output>
    );
  },
  ImageZoomInButton = function ImageZoomInButton(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    return (
      <button
        aria-label="Zoom in"
        className="image-popover-zoom-button image-popover-zoom-step"
        disabled={!panZoom.canZoomIn}
        onClick={panZoom.zoomIn}
        title="Zoom in (+)"
        type="button"
      >
        +
      </button>
    );
  },
  ImageZoomStepper = function ImageZoomStepper(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    return (
      <div className="image-popover-zoom-stepper">
        <ImageZoomOutButton {...panZoom} />
        <ImageZoomReadout zoomPercent={panZoom.zoomPercent} />
        <ImageZoomInButton {...panZoom} />
      </div>
    );
  },
  renderZoomControls = function renderZoomControls(
    panZoom: ZoomControlsPanZoom,
  ): JSX.Element {
    return (
      <div aria-label="Image zoom" className="image-popover-zoom" role="group">
        <ImageZoomSegments {...panZoom} />
        <ImageZoomStepper {...panZoom} />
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
