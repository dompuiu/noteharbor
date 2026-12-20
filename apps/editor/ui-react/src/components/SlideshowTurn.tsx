import { getNeighbourLabel } from "../lib/noteLabels";
import type { Note } from "../types/domain";

interface SlideshowTurnProps {
  direction: "previous" | "next";
  edgeCopy: string;
  note: Note | undefined;
  onTurn: () => void;
}

// One foot turn. The direction decides the arrow side and the label; the
// Caller supplies the edge copy and the handler.
export const SlideshowTurn = function SlideshowTurn({
  direction,
  edgeCopy,
  note,
  onTurn,
}: SlideshowTurnProps) {
  const next = direction === "next";
  let directionLabel, name, resolvedTitle;
  if (next) {
    directionLabel = "Next";
  } else {
    directionLabel = "Previous";
  }

  if (note) {
    name = getNeighbourLabel(note);
  } else {
    name = edgeCopy;
  }

  if (next) {
    resolvedTitle = "→";
  } else {
    resolvedTitle = "←";
  }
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
