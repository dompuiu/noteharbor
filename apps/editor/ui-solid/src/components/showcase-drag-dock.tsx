/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Drag dock keeps the drop readout and ancestor level rail together. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";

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

const DragLevelButtonSolid = function DragLevelButtonSolid(
    properties: DragLevelButtonProperties,
  ): JSX.Element {
    return (
      <button
        class="showcase-drag-level"
        onDragLeave={(event): void => {
          event.currentTarget.classList.remove("is-target");
        }}
        onDragOver={(event): void => {
          event.preventDefault();
          if (event.dataTransfer) {
            Reflect.set(event.dataTransfer, "dropEffect", "move");
          }
          event.currentTarget.classList.add("is-target");
        }}
        onDrop={(event): void => {
          event.preventDefault();
          event.currentTarget.classList.remove("is-target");
          properties.onDropAtLevel(properties.level.id);
        }}
        title={`Move to the end of ${properties.level.name}`}
        type="button"
      >
        {properties.level.name}
      </button>
    );
  },
  DragLevelListSolid = function DragLevelListSolid(
    properties: DragLevelListProperties,
  ): JSX.Element {
    return (
      <For each={properties.displayPath} keyed={(level) => level.id}>
        {(level) => {
          return (
            <DragLevelButtonSolid
              level={level()}
              onDropAtLevel={properties.onDropAtLevel}
            />
          );
        }}
      </For>
    );
  },
  DragLevelsGroupSolid = function DragLevelsGroupSolid(
    properties: DragLevelListProperties,
  ): JSX.Element {
    return (
      <Show when={properties.displayPath.length > 0}>
        <div
          aria-label="Move to a level"
          class="showcase-drag-levels"
          role="group"
        >
          <span class="showcase-drag-levels-label">Move to</span>
          <DragLevelListSolid
            displayPath={properties.displayPath}
            onDropAtLevel={properties.onDropAtLevel}
          />
        </div>
      </Show>
    );
  },
  // The canvas-level drag readout and the ancestor rail. The rail is the only
  // Outdent gesture when the target level's cards are not on screen.
  ShowcaseDragDock = function ShowcaseDragDock(
    properties: ShowcaseDragDockProperties,
  ): JSX.Element {
    return (
      <div class="showcase-drag-dock">
        <p aria-hidden="true" class="showcase-drag-outcome">
          {properties.outcomeLabel}
        </p>
        <DragLevelsGroupSolid
          displayPath={properties.displayPath}
          onDropAtLevel={properties.onDropAtLevel}
        />
      </div>
    );
  };

export default ShowcaseDragDock;
