import type DomainTypes from "../types/domain";

interface ShowcaseDragDockProperties {
  displayPath: DomainTypes.ShowcaseNode[];
  outcomeLabel: string;
  onDropAtLevel: (levelId: number | undefined) => void;
}

// The canvas-level drag readout and the ancestor rail. The rail is the only
// Outdent gesture when the target level's cards are not on screen.
const ShowcaseDragDock = function ShowcaseDragDock({
  displayPath,
  outcomeLabel,
  onDropAtLevel,
}: ShowcaseDragDockProperties) {
  return (
    <div className="showcase-drag-dock">
      <p aria-hidden="true" className="showcase-drag-outcome">
        {outcomeLabel}
      </p>
      {displayPath.length > 0 && (
        <div
          aria-label="Move to a level"
          className="showcase-drag-levels"
          role="group"
        >
          <span className="showcase-drag-levels-label">Move to</span>
          {displayPath.map((level) => {
            const returnValue = (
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
            );
            return returnValue;
          })}
        </div>
      )}
    </div>
  );
};

export default ShowcaseDragDock;
