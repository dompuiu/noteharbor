"use no memo";

import type DomainTypes from "../types/domain";
import type { JSX } from "react";

interface ShowcaseDragDockProperties {
  readonly displayPath: readonly DomainTypes.ShowcaseNode[];
  readonly outcomeLabel: string;
  readonly onDropAtLevel: (levelId: number | undefined) => void;
}

interface DragLevelButtonProperties {
  readonly level: DomainTypes.ShowcaseNode;
  readonly onDropAtLevel: (levelId: number | undefined) => void;
}

interface DragLevelListProperties {
  readonly displayPath: readonly DomainTypes.ShowcaseNode[];
  readonly onDropAtLevel: (levelId: number | undefined) => void;
}

const handleLevelDragLeave = function handleLevelDragLeave(
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ): void {
    event.currentTarget.classList.remove("is-target");
  },
  handleLevelDragOver = function handleLevelDragOver(
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
    Reflect.set(event.dataTransfer, "dropEffect", "move");
    event.currentTarget.classList.add("is-target");
  },
  createLevelDropHandler = function createLevelDropHandler(
    levelId: number,
    onDropAtLevel: (levelId: number | undefined) => void,
  ): (event: LockedReactDragEvent<LockedHTMLButtonElement>) => void {
    return function handleLevelDrop(event): void {
      event.preventDefault();
      event.currentTarget.classList.remove("is-target");
      onDropAtLevel(levelId);
    };
  },
  DragLevelButton = function DragLevelButton(
    properties: DragLevelButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="showcase-drag-level"
        onDragLeave={handleLevelDragLeave}
        onDragOver={handleLevelDragOver}
        onDrop={createLevelDropHandler(
          properties.level.id,
          properties.onDropAtLevel,
        )}
        title={`Move to the end of ${properties.level.name}`}
        type="button"
      >
        {properties.level.name}
      </button>
    );
  },
  DragLevelList = function DragLevelList(
    properties: DragLevelListProperties,
  ): JSX.Element {
    return (
      <>
        {properties.displayPath.map((level) => {
          const returnValue = (
            <DragLevelButton
              key={level.id}
              level={level}
              onDropAtLevel={properties.onDropAtLevel}
            />
          );
          return returnValue;
        })}
      </>
    );
  },
  DragLevelsGroup = function DragLevelsGroup(
    properties: DragLevelListProperties,
  ): JSX.Element | undefined {
    if (properties.displayPath.length === 0) {
      return undefined;
    }
    return (
      <div
        aria-label="Move to a level"
        className="showcase-drag-levels"
        role="group"
      >
        <span className="showcase-drag-levels-label">Move to</span>
        <DragLevelList
          displayPath={properties.displayPath}
          onDropAtLevel={properties.onDropAtLevel}
        />
      </div>
    );
  },
  // The canvas-level drag readout and the ancestor rail. The rail is the only
  // Outdent gesture when the target level's cards are not on screen.
  ShowcaseDragDock = function ShowcaseDragDock(
    properties: ShowcaseDragDockProperties,
  ): JSX.Element {
    return (
      <div className="showcase-drag-dock">
        <p aria-hidden="true" className="showcase-drag-outcome">
          {properties.outcomeLabel}
        </p>
        <DragLevelsGroup
          displayPath={properties.displayPath}
          onDropAtLevel={properties.onDropAtLevel}
        />
      </div>
    );
  };

export default ShowcaseDragDock;
