import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import noteLabelsModule from "../lib/note-labels";

interface SlideshowTurnProperties {
  readonly direction: "previous" | "next";
  readonly edgeCopy: string;
  readonly note: DomainTypes.Note | undefined;
  readonly onTurn: () => void;
}

interface SlideshowTurnContentProperties {
  readonly directionLabel: string;
  readonly isNext: boolean;
  readonly name: string;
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
  TurnArrowLeft = function TurnArrowLeft(): JSX.Element {
    return (
      <span aria-hidden="true" className="slideshow-turn-arrow">
        &larr;
      </span>
    );
  },
  TurnArrowRight = function TurnArrowRight(): JSX.Element {
    return (
      <span aria-hidden="true" className="slideshow-turn-arrow">
        &rarr;
      </span>
    );
  },
  SlideshowTurnContent = function SlideshowTurnContent({
    directionLabel,
    isNext,
    name,
  }: SlideshowTurnContentProperties): JSX.Element {
    return (
      <>
        {!isNext && <TurnArrowLeft />}
        <span className="slideshow-turn-text">
          <span className="slideshow-turn-direction">{directionLabel}</span>
          <span className="slideshow-turn-name">{name}</span>
        </span>
        {isNext && <TurnArrowRight />}
      </>
    );
  },
  SlideshowTurn = function SlideshowTurn(
    properties: SlideshowTurnProperties,
  ): JSX.Element {
    const isNext = properties.direction === "next",
      directionLabel = resolveDirectionLabel(isNext),
      name = resolveTurnName(properties.note, properties.edgeCopy),
      content = { directionLabel, isNext, name };
    return (
      <button
        aria-label={`${directionLabel} note: ${name}`}
        className={`button slideshow-turn slideshow-turn--${properties.direction}`}
        disabled={!properties.note}
        onClick={properties.onTurn}
        title={`${directionLabel} note (${resolveArrowTitle(isNext)})`}
        type="button"
      >
        <SlideshowTurnContent {...content} />
      </button>
    );
  };

export default SlideshowTurn;
