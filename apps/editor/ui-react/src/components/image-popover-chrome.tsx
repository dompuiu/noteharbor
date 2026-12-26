"use no memo";

import type ImagePopoverChromeTypes from "./image-popover-chrome-types";
import type { JSX } from "react";
import NoteCounter from "./note-counter";
import imagePopoverChromeControlsModule from "./image-popover-chrome-controls";

type ImagePopoverChromeProperties =
  ImagePopoverChromeTypes["ImagePopoverChromeProperties"];
type ImagePopoverIdentityProperties =
  ImagePopoverChromeTypes["ImagePopoverIdentityProperties"];

interface ImagePopoverMetaProperties {
  readonly collection: string;
  readonly content: LockedReactNode;
  readonly noteLabel: string;
  readonly titleId: string;
}

interface ImagePopoverActionsProperties {
  readonly content: LockedReactNode;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly onClose: () => void;
  readonly onJump: (position: number) => void;
  readonly zoomed: boolean;
}

const { POPOVER_SIDES, renderOptionalZoomControls, renderSidePicker } =
    imagePopoverChromeControlsModule,
  dataShortcutLabel = function dataShortcutLabel(isZoomed: boolean): string {
    if (isZoomed) {
      return "Esc ×2";
    }

    return "Esc";
  },
  createImageJumpHandler = function createImageJumpHandler(
    onJump: (position: number) => void,
  ): (position: number | undefined) => void {
    return function handleImageJump(position: number | undefined): void {
      if (position !== undefined) {
        onJump(position);
      }
    };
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
  ImagePopoverMeta = function ImagePopoverMeta(
    properties: ImagePopoverMetaProperties,
  ): JSX.Element {
    return (
      <div className="image-popover-meta">
        <ImagePopoverIdentity
          noteLabel={properties.noteLabel}
          titleId={properties.titleId}
        >
          {properties.content}
        </ImagePopoverIdentity>
        {Boolean(properties.collection) && (
          <p className="image-popover-collection-name">
            {properties.collection}
          </p>
        )}
      </div>
    );
  },
  ImagePopoverCounter = function ImagePopoverCounter(
    properties: ImagePopoverActionsProperties,
  ): JSX.Element {
    return (
      <NoteCounter
        countNoun="Image"
        jumpLabel="Image position"
        onJump={createImageJumpHandler(properties.onJump)}
        position={properties.counterPosition}
        showArrows={false}
        total={properties.counterTotal}
        valueRole="spinbutton"
        variant="dark"
      />
    );
  },
  ImagePopoverCloseButton = function ImagePopoverCloseButton(
    properties: ImagePopoverActionsProperties,
  ): JSX.Element {
    return (
      <button
        aria-label="Close preview"
        className="button image-popover-close"
        data-shortcut={dataShortcutLabel(properties.zoomed)}
        onClick={properties.onClose}
        title="Close preview (Esc twice when zoomed)"
        type="button"
      >
        Close
      </button>
    );
  },
  ImagePopoverActions = function ImagePopoverActions(
    properties: ImagePopoverActionsProperties,
  ): JSX.Element {
    return (
      <div className="image-popover-actions">
        {properties.content}
        <ImagePopoverCounter {...properties} />
        <ImagePopoverCloseButton {...properties} />
      </div>
    );
  },
  buildChromeMetaProperties = function buildChromeMetaProperties(
    properties: ImagePopoverChromeProperties,
  ): ImagePopoverMetaProperties {
    return {
      collection: properties.collection,
      content: renderSidePicker({
        availableSides: properties.availableSides,
        onSelectSide: properties.onSelectSide,
        side: properties.side,
      }),
      noteLabel: properties.noteLabel,
      titleId: properties.titleId,
    };
  },
  buildChromeActionsProperties = function buildChromeActionsProperties(
    properties: ImagePopoverChromeProperties,
  ): ImagePopoverActionsProperties {
    return {
      content: renderOptionalZoomControls(
        properties.panZoom,
        properties.hasSource,
      ),
      counterPosition: properties.counterPosition,
      counterTotal: properties.counterTotal,
      onClose: properties.onClose,
      onJump: properties.onJump,
      zoomed: properties.panZoom.zoomed,
    };
  },
  ImagePopoverTopbar = function ImagePopoverTopbar(
    properties: ImagePopoverChromeProperties,
  ): JSX.Element {
    return (
      <div className="image-popover-topbar">
        <ImagePopoverMeta {...buildChromeMetaProperties(properties)} />
        <ImagePopoverActions {...buildChromeActionsProperties(properties)} />
      </div>
    );
  },
  ImagePopoverAnnouncer = function ImagePopoverAnnouncer({
    announcement,
    statusId,
  }: {
    readonly announcement: string;
    readonly statusId: string;
  }): JSX.Element {
    return (
      <span className="image-popover-announcer" id={statusId} role="status">
        {announcement}
      </span>
    );
  },
  ImagePopoverChrome = function ImagePopoverChrome(
    properties: ImagePopoverChromeProperties,
  ): JSX.Element {
    return (
      <>
        <ImagePopoverAnnouncer
          announcement={properties.announcement}
          statusId={properties.statusId}
        />
        <ImagePopoverTopbar {...properties} />
      </>
    );
  },
  imagePopoverChromeModule = {
    ImagePopoverChrome,
    POPOVER_SIDES,
  };

export default imagePopoverChromeModule;
