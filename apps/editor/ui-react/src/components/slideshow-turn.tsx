import type DomainTypes from "../types/domain";
import noteLabelsModule from "../lib/note-labels";

interface SlideshowTurnProps {
  direction: "previous" | "next";
  edgeCopy: string;
  note: DomainTypes.Note | undefined;
  onTurn: () => void;
}

// One foot turn. The direction decides the arrow side and the label; the
// Caller supplies the edge copy and the handler.
const { getNeighbourLabel } = noteLabelsModule,
  resolveDirectionLabel = function resolveDirectionLabel(
    next: boolean,
  ): string {
    if (next) {
      return "Next";
    }
    return "Previous";
  },
  resolveTurnName = function resolveTurnName(
    note: DomainTypes.Note | undefined,
    edgeCopy: string,
  ): string {
    if (note) {
      return getNeighbourLabel(note);
    }
    return edgeCopy;
  },
  resolveArrowTitle = function resolveArrowTitle(next: boolean): string {
    if (next) {
      return "→";
    }
    return "←";
  },
  SlideshowTurn = function SlideshowTurn({
    direction,
    edgeCopy,
    note,
    onTurn,
  }: SlideshowTurnProps) {
    const next = direction === "next",
      directionLabel = resolveDirectionLabel(next),
      name = resolveTurnName(note, edgeCopy),
      resolvedTitle = resolveArrowTitle(next);
    return (
      <button
        aria-label={`${directionLabel} note: ${name}`}
        className={`button slideshow-turn slideshow-turn--${direction}`}
        disabled={!note}
        onClick={onTurn}
        title={`${directionLabel} note (${resolvedTitle})`}
        type="button"
      >
        {!next && (
          <span aria-hidden="true" className="slideshow-turn-arrow">
            &larr;
          </span>
        )}
        <span className="slideshow-turn-text">
          <span className="slideshow-turn-direction">{directionLabel}</span>
          <span className="slideshow-turn-name">{name}</span>
        </span>
        {Boolean(next) && (
          <span aria-hidden="true" className="slideshow-turn-arrow">
            &rarr;
          </span>
        )}
      </button>
    );
  };

export default SlideshowTurn;
