import type DomainTypes from "../types/domain";
import noteLabelsModule from "../lib/note-labels";

interface SlideshowTurnProperties {
  direction: "previous" | "next";
  edgeCopy: string;
  note: DomainTypes.Note | undefined;
  onTurn: () => void;
}

// One foot turn. The direction decides the arrow side and the label; the
// Caller supplies the edge copy and the handler.
const { getNeighbourLabel } = noteLabelsModule,
  resolveDirectionLabel = function resolveDirectionLabel(
    isNext: boolean,
  ): string {
    if (isNext) {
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
  resolveArrowTitle = function resolveArrowTitle(isNext: boolean): string {
    if (isNext) {
      return "→";
    }
    return "←";
  },
  SlideshowTurn = function SlideshowTurn({
    direction,
    edgeCopy,
    note,
    onTurn,
  }: SlideshowTurnProperties) {
    const isNext = direction === "next",
      directionLabel = resolveDirectionLabel(isNext),
      name = resolveTurnName(note, edgeCopy),
      resolvedTitle = resolveArrowTitle(isNext);
    return (
      <button
        aria-label={`${directionLabel} note: ${name}`}
        className={`button slideshow-turn slideshow-turn--${direction}`}
        disabled={!note}
        onClick={onTurn}
        title={`${directionLabel} note (${resolvedTitle})`}
        type="button"
      >
        {!isNext && (
          <span aria-hidden="true" className="slideshow-turn-arrow">
            &larr;
          </span>
        )}
        <span className="slideshow-turn-text">
          <span className="slideshow-turn-direction">{directionLabel}</span>
          <span className="slideshow-turn-name">{name}</span>
        </span>
        {Boolean(isNext) && (
          <span aria-hidden="true" className="slideshow-turn-arrow">
            &rarr;
          </span>
        )}
      </button>
    );
  };

export default SlideshowTurn;
