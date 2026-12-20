import { NoteCounter } from "./NoteCounter";
import type { ImagePanZoom } from "../lib/useImagePanZoom";

export const POPOVER_SIDES = [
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
  }: ImagePopoverChromeProps) {
    const { actualSize, canZoomIn, canZoomOut, zoomPercent, zoomed } = panZoom;

    let sideAvailable = function sideAvailable(kind: string): boolean {
        return availableSides.includes(kind);
      },
      // A side with no image keeps its toggle visible but inert: `aria-disabled`
      // Rather than `disabled` so the pressed state stays readable to assistive
      // Tech. The caller owns how the switch moves through its sequence.
      selectSide = function selectSide(kind: string): void {
        if (kind === side || !sideAvailable(kind) || !onSelectSide) {
          return;
        }

        onSelectSide(kind);
      };

    return (
      <>
        <span className="image-popover-announcer" id={statusId} role="status">
          {announcement}
        </span>
        <div className="image-popover-topbar">
          <div className="image-popover-meta">
            <div className="image-popover-identity">
              <h2 className="image-popover-note-label" id={titleId}>
                {noteLabel}
              </h2>
              {side ? (
                <div
                  aria-label="Image side"
                  className="image-popover-sides"
                  role="group"
                >
                  {POPOVER_SIDES.map((option) => {
                    const available = sideAvailable(option.kind);

                    return (
                      <button
                        aria-disabled={available ? undefined : true}
                        aria-pressed={side === option.kind}
                        className="image-popover-side-button"
                        key={option.kind}
                        onClick={() => selectSide(option.kind)}
                        title={
                          available
                            ? `Show the ${option.label.toLowerCase()} image`
                            : `No ${option.label.toLowerCase()} image for this note`
                        }
                        type="button"
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
            {collection ? (
              <p className="image-popover-collection-name">{collection}</p>
            ) : null}
          </div>
          <div className="image-popover-actions">
            {hasSource ? (
              <div
                aria-label="Image zoom"
                className="image-popover-zoom"
                role="group"
              >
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
                    aria-disabled={actualSize.inert ? true : undefined}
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
                    {zoomPercent ? `${zoomPercent}%` : "—"}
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
            ) : null}
            <NoteCounter
              countNoun="Image"
              jumpLabel="Image position"
              onJump={(position) => {
                if (position != null) {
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
              data-shortcut={zoomed ? "Esc ×2" : "Esc"}
              onClick={onClose}
              title="Close preview (Esc twice when zoomed)"
              type="button"
            >
              Close
            </button>
          </div>
        </div>
      </>
    );
  };

interface ImagePopoverChromeProps {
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
  side: string | null;
  statusId: string;
  titleId: string;
}
