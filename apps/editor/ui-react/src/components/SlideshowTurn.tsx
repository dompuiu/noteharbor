import { getNeighbourLabel } from "../lib/noteLabels";
import type { Note } from "../types/domain";

interface SlideshowTurnProps {
  direction: "previous" | "next";
  edgeCopy: string;
  note: Note | null;
  onTurn: () => void;
}

// One foot turn. The direction decides the arrow side and the label; the
// caller supplies the edge copy and the handler.
export function SlideshowTurn({
  direction,
  edgeCopy,
  note,
  onTurn,
}: SlideshowTurnProps) {
  const next = direction === "next";
  const directionLabel = next ? "Next" : "Previous";
  const name = note ? getNeighbourLabel(note) : edgeCopy;

  return (
    <button
      aria-label={`${directionLabel} note: ${name}`}
      className={`button slideshow-turn slideshow-turn--${direction}`}
      disabled={!note}
      onClick={onTurn}
      title={`${directionLabel} note (${next ? "→" : "←"})`}
      type="button"
    >
      {next ? null : (
        <span aria-hidden="true" className="slideshow-turn-arrow">
          &larr;
        </span>
      )}
      <span className="slideshow-turn-text">
        <span className="slideshow-turn-direction">{directionLabel}</span>
        <span className="slideshow-turn-name">{name}</span>
      </span>
      {next ? (
        <span aria-hidden="true" className="slideshow-turn-arrow">
          &rarr;
        </span>
      ) : null}
    </button>
  );
}
