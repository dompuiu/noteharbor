import { showcaseNodeLabel, showcaseNodeTypeLabel } from "../lib/showcaseTree";
import type { DragEvent as ReactDragEvent } from "react";
import type { ShowcaseNode } from "../types/domain";

type DrawerPlacement = "before" | "after" | "into";

interface DrawerTarget {
  childId: number | undefined;
  parentId: number | undefined;
  placement: DrawerPlacement;
}

interface DrawerRowOptions {
  parentId: number | undefined;
  children: ShowcaseNode[];
}

interface DrawerSurfaceOptions {
  children?: ShowcaseNode[];
}

interface ShowcaseSpringDrawerProps {
  drawerTarget: DrawerTarget | undefined;
  draggedId: number | undefined;
  items: ShowcaseNode[];
  label: string | undefined;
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
  const empty = items.length === 0;
  let emptyTarget, surfaceTarget, resolvedClassName, content;
  if (!empty || !drawerTarget) {
    emptyTarget = false;
  } else {
    emptyTarget =
      drawerTarget.parentId === parentId && drawerTarget.placement === "into";
  }

  surfaceTarget =
    !empty &&
    drawerTarget?.childId == undefined &&
    drawerTarget?.parentId === parentId &&
    drawerTarget.placement === "into";

  if (surfaceTarget) {
    resolvedClassName = " showcase-spring-drawer--target";
  } else {
    resolvedClassName = "";
  }

  if (empty) {
    let resolvedClassName2;
    if (emptyTarget) {
      resolvedClassName2 = " showcase-spring-empty--target";
    } else {
      resolvedClassName2 = "";
    }
    content = (
      <p className={`showcase-spring-empty${resolvedClassName2}`}>
        Empty — release to move the card inside
      </p>
    );
  } else {
    content = (
      <ul className="showcase-spring-list">
        {items.map((node) => {
          let placement, resolvedClassName, resolvedClassName2, content;
          if (
            drawerTarget?.childId === node.id &&
            drawerTarget.parentId === parentId
          ) {
            placement = drawerTarget.placement;
          } else {
            placement = undefined;
          }

          if (placement) {
            resolvedClassName = ` showcase-spring-row--drop-${placement}`;
          } else {
            resolvedClassName = "";
          }

          if (node.id === draggedId) {
            resolvedClassName2 = " showcase-spring-row--source";
          } else {
            resolvedClassName2 = "";
          }

          if (node.node_type === "grouping") {
            let resolvedClassName3;
            if (
              drawerTarget?.parentId === node.id &&
              drawerTarget.placement === "into"
            ) {
              resolvedClassName3 = " showcase-spring-into--target";
            } else {
              resolvedClassName3 = "";
            }
            content = (
              <span
                className={`showcase-spring-into${resolvedClassName3}`}
                onDragOver={(event) => onDragOverInto?.(event, node.id)}
                onDrop={(event) =>
                  onDropInto?.(event, node.id, {
                    children: node.children,
                  })
                }
              >
                Into
              </span>
            );
          } else {
            content = undefined;
          }
          return (
            <li
              className={`showcase-spring-row${resolvedClassName}${
                resolvedClassName2
              }`}
              key={node.id}
              onDragOver={(event) =>
                onDragOverRow?.(event, node.id, {
                  children: items,
                  parentId,
                })
              }
              onDrop={(event) =>
                onDropRow?.(event, node.id, { children: items, parentId })
              }
            >
              <span className="showcase-spring-row-label">
                {showcaseNodeLabel(node)}
              </span>
              {content}
              <span className="showcase-spring-row-type">
                {showcaseNodeTypeLabel(node)}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <div
      className={`showcase-spring-drawer${resolvedClassName}`}
      data-showcase-spring={parentId}
      onDragOver={(event) => onDragOverSurface?.(event, { children: items })}
      onDrop={(event) => onDropSurface?.(event, { children: items })}
    >
      <p className="showcase-spring-title">
        <span>Inside</span>
        <span className="showcase-spring-name">{label}</span>
      </p>
      {content}
    </div>
  );
};

export { ShowcaseSpringDrawer };
