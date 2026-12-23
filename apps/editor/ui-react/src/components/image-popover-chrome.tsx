import type ImagePopoverChromeTypes from "./image-popover-chrome-types";
import type { JSX } from "react";
import NoteCounter from "./note-counter";
import imagePopoverChromeControlsModule from "./image-popover-chrome-controls";

type ImagePopoverChromeProperties =
  ImagePopoverChromeTypes["ImagePopoverChromeProperties"];
type ImagePopoverIdentityProperties =
  ImagePopoverChromeTypes["ImagePopoverIdentityProperties"];

const { POPOVER_SIDES, renderOptionalZoomControls, renderSidePicker } =
    imagePopoverChromeControlsModule,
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

export default imagePopoverChromeModule;
