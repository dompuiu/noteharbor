import type { DragState } from "../lib/showcaseScreen";
import type { ShowcaseNode } from "../types/domain";

interface ShowcaseDragDockProps {
  displayPath: ShowcaseNode[];
  dragState: DragState;
  outcomeLabel: string;
  onDropAtLevel: (levelId: number | null) => void;
}

// The canvas-level drag readout and the ancestor rail. The rail is the only
// outdent gesture when the target level's cards are not on screen.
export function ShowcaseDragDock({
  displayPath,
  dragState,
  outcomeLabel,
  onDropAtLevel,
}: ShowcaseDragDockProps) {
  return (
    <div className="showcase-drag-dock">
      <p aria-hidden="true" className="showcase-drag-outcome">
        {outcomeLabel}
      </p>
      {displayPath.length ? (
        <div
          aria-label="Move to a level"
          className="showcase-drag-levels"
          role="group"
        >
          <span className="showcase-drag-levels-label">Move to</span>
          {displayPath.map((level) => (
            <button
              className="showcase-drag-level"
              key={level.id}
              onDragLeave={(event) =>
                event.currentTarget.classList.remove("is-target")
              }
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                event.currentTarget.classList.add("is-target");
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.currentTarget.classList.remove("is-target");
                onDropAtLevel(level.id);
              }}
              title={`Move to the end of ${level.name}`}
              type="button"
            >
              {level.name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

