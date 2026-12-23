import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import noteLabelsModule from "../lib/note-labels";

interface SlideshowTurnProperties {
  readonly direction: "previous" | "next";
  readonly edgeCopy: string;
  readonly note: DomainTypes.Note | undefined;
  readonly onTurn: () => void;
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
  }: SlideshowTurnProperties): JSX.Element {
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
        {isNext && (
          <span aria-hidden="true" className="slideshow-turn-arrow">
            &rarr;
          </span>
        )}
      </button>
    );
  };

export default SlideshowTurn;
