import type { DragEvent as ReactDragEvent } from "react";
import { showcaseNodeLabel, showcaseNodeTypeLabel } from "../lib/showcaseTree";
import type { ShowcaseNode } from "../types/domain";

type DrawerPlacement = "before" | "after" | "into";

interface DrawerTarget {
  childId: number | null;
  parentId: number | null;
  placement: DrawerPlacement;
}

interface DrawerRowOptions {
  parentId: number | null;
  children: ShowcaseNode[];
}

interface DrawerSurfaceOptions {
  children?: ShowcaseNode[];
}

interface ShowcaseSpringDrawerProps {
  drawerTarget: DrawerTarget | null;
  draggedId: number | null;
  items: ShowcaseNode[];
  label: string | null;
  onDragOverSurface?: (
    event: ReactDragEvent<HTMLElement>,
    options?: DrawerSurfaceOptions,
  ) => void;
  onDragOverInto?: (event: ReactDragEvent<HTMLElement>, nodeId: number) => void;
  onDragOverRow?: (
    event: ReactDragEvent<HTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  onDropSurface?: (
    event: ReactDragEvent<HTMLElement>,
    options?: DrawerSurfaceOptions,
  ) => void;
  onDropInto?: (
    event: ReactDragEvent<HTMLElement>,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
  onDropRow?: (
    event: ReactDragEvent<HTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  parentId: number;
}

// The spring-opened drawer under a container card. It is a drop surface, not a
// Second card grid: each direct child is one row whose top and bottom halves
// Are insertion targets, so a drop lands exactly where the collector points
// Without reading a line between cards.
const ShowcaseSpringDrawer = function ShowcaseSpringDrawer({
  drawerTarget,
  draggedId,
  items,
  label,
  onDragOverSurface,
  onDragOverInto,
  onDragOverRow,
  onDropSurface,
  onDropInto,
  onDropRow,
  parentId,
}: ShowcaseSpringDrawerProps) {
  const empty = items.length === 0,
    emptyTarget =
      !empty || !drawerTarget
        ? false
        : drawerTarget.parentId === parentId &&
          drawerTarget.placement === "into",
    surfaceTarget =
      !empty &&
      drawerTarget?.childId == null &&
      drawerTarget?.parentId === parentId &&
      drawerTarget.placement === "into";

  return (
    <div
      className={`showcase-spring-drawer${surfaceTarget ? " showcase-spring-drawer--target" : ""}`}
      data-showcase-spring={parentId}
      onDragOver={(event) => onDragOverSurface?.(event, { children: items })}
      onDrop={(event) => onDropSurface?.(event, { children: items })}
    >
      <p className="showcase-spring-title">
        <span>Inside</span>
        <span className="showcase-spring-name">{label}</span>
      </p>
      {empty ? (
        <p
          className={`showcase-spring-empty${emptyTarget ? " showcase-spring-empty--target" : ""}`}
        >
          Empty — release to move the card inside
        </p>
      ) : (
        <ul className="showcase-spring-list">
          {items.map((node) => {
            const placement =
              drawerTarget?.childId === node.id &&
              drawerTarget.parentId === parentId
                ? drawerTarget.placement
                : null;
            return (
              <li
                className={`showcase-spring-row${placement ? ` showcase-spring-row--drop-${placement}` : ""}${
                  node.id === draggedId ? " showcase-spring-row--source" : ""
                }`}
                key={node.id}
                onDragOver={(event) =>
                  onDragOverRow?.(event, node.id, {
                    parentId,
                    children: items,
                  })
                }
                onDrop={(event) =>
                  onDropRow?.(event, node.id, { parentId, children: items })
                }
              >
                <span className="showcase-spring-row-label">
                  {showcaseNodeLabel(node)}
                </span>
                {node.node_type === "grouping" ? (
                  <span
                    className={`showcase-spring-into${
                      drawerTarget?.parentId === node.id &&
                      drawerTarget.placement === "into"
                        ? " showcase-spring-into--target"
                        : ""
                    }`}
                    onDragOver={(event) => onDragOverInto?.(event, node.id)}
                    onDrop={(event) =>
                      onDropInto?.(event, node.id, {
                        children: node.children,
                      })
                    }
                  >
                    Into
                  </span>
                ) : null}
                <span className="showcase-spring-row-type">
                  {showcaseNodeTypeLabel(node)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export { ShowcaseSpringDrawer };
