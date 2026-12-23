import type { JSX } from "react";
import type ShowcaseSpringDrawerTypes from "./showcase-spring-drawer-types";
import SpringDrawerContent from "./showcase-spring-drawer-rows";
import showcaseSpringDrawerHelpersModule from "./showcase-spring-drawer-helpers";

type ShowcaseSpringDrawerProperties =
  ShowcaseSpringDrawerTypes["showcaseSpringDrawerProperties"];

const {
    isDrawerDragEvent,
    isDrawerEmptyTarget,
    isSurfaceTarget,
    surfaceClassName,
  } = showcaseSpringDrawerHelpersModule,
  // The spring-opened drawer under a container card. It is a drop surface, not a
  // Second card grid: each direct child is one row whose top and bottom halves
  // Are insertion targets, so a drop lands exactly where the collector points
  // Without reading a line between cards.
  ShowcaseSpringDrawer = function ShowcaseSpringDrawer({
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
  }: ShowcaseSpringDrawerProperties): JSX.Element {
    const isEmpty = items.length === 0,
      isEmptyTarget = isDrawerEmptyTarget(isEmpty, drawerTarget, parentId),
      isTargetSurface = isSurfaceTarget(isEmpty, drawerTarget, parentId);

    return (
      <div
        className={`showcase-spring-drawer${surfaceClassName(isTargetSurface)}`}
        data-showcase-spring={parentId}
        onDragOver={(event: unknown): void => {
          if (isDrawerDragEvent(event)) {
            onDragOverSurface?.(event, { children: items });
          }
        }}
        onDrop={(event: unknown): void => {
          if (isDrawerDragEvent(event)) {
            onDropSurface?.(event, { children: items });
          }
        }}
      >
        <p className="showcase-spring-title">
          <span>Inside</span>
          <span className="showcase-spring-name">{label}</span>
        </p>
        <SpringDrawerContent
          draggedId={draggedId}
          drawerTarget={drawerTarget}
          empty={isEmpty}
          emptyTarget={isEmptyTarget}
          items={items}
          onDragOverInto={onDragOverInto}
          onDragOverRow={onDragOverRow}
          onDropInto={onDropInto}
          onDropRow={onDropRow}
          parentId={parentId}
        />
      </div>
    );
  };

export default ShowcaseSpringDrawer;
