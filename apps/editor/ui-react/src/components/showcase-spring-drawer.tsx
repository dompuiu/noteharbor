"use no memo";

import type { ComponentProps, JSX } from "react";
import type ShowcaseSpringDrawerTypes from "./showcase-spring-drawer-types";
import SpringDrawerContent from "./showcase-spring-drawer-rows";
import showcaseSpringDrawerHelpersModule from "./showcase-spring-drawer-helpers";

type ShowcaseSpringDrawerProperties =
  ShowcaseSpringDrawerTypes["showcaseSpringDrawerProperties"];
type SpringDrawerContentComponentProperties = ComponentProps<
  typeof SpringDrawerContent
>;

interface SpringDrawerTargetFlags {
  readonly isEmpty: boolean;
  readonly isEmptyTarget: boolean;
  readonly isTargetSurface: boolean;
}

interface SpringDrawerTitleProperties {
  readonly label: string | undefined;
}

const {
    isDrawerDragEvent,
    isDrawerEmptyTarget,
    isSurfaceTarget,
    surfaceClassName,
  } = showcaseSpringDrawerHelpersModule,
  springDrawerTargetFlags = function springDrawerTargetFlags(
    properties: ShowcaseSpringDrawerProperties,
  ): SpringDrawerTargetFlags {
    const isEmpty = properties.items.length === 0,
      isEmptyTarget = isDrawerEmptyTarget(
        isEmpty,
        properties.drawerTarget,
        properties.parentId,
      ),
      isTargetSurface = isSurfaceTarget(
        isEmpty,
        properties.drawerTarget,
        properties.parentId,
      );
    return { isEmpty, isEmptyTarget, isTargetSurface };
  },
  springDrawerContentProperties = function springDrawerContentProperties(
    properties: ShowcaseSpringDrawerProperties,
    flags: SpringDrawerTargetFlags,
  ): SpringDrawerContentComponentProperties {
    return {
      draggedId: properties.draggedId,
      drawerTarget: properties.drawerTarget,
      empty: flags.isEmpty,
      emptyTarget: flags.isEmptyTarget,
      items: properties.items,
      onDragOverInto: properties.onDragOverInto,
      onDragOverRow: properties.onDragOverRow,
      onDropInto: properties.onDropInto,
      onDropRow: properties.onDropRow,
      parentId: properties.parentId,
    };
  },
  createSurfaceDragOver = function createSurfaceDragOver(
    properties: ShowcaseSpringDrawerProperties,
  ): (event: unknown) => void {
    return (event): void => {
      if (isDrawerDragEvent(event)) {
        properties.onDragOverSurface?.(event, {
          children: properties.items,
        });
      }
    };
  },
  createSurfaceDrop = function createSurfaceDrop(
    properties: ShowcaseSpringDrawerProperties,
  ): (event: unknown) => void {
    return (event): void => {
      if (isDrawerDragEvent(event)) {
        properties.onDropSurface?.(event, { children: properties.items });
      }
    };
  },
  SpringDrawerTitle = function SpringDrawerTitle({
    label,
  }: SpringDrawerTitleProperties): JSX.Element {
    return (
      <p className="showcase-spring-title">
        <span>Inside</span>
        <span className="showcase-spring-name">{label}</span>
      </p>
    );
  },
  // The spring-opened drawer under a container card. It is a drop surface, not a
  // Second card grid: each direct child is one row whose top and bottom halves
  // Are insertion targets, so a drop lands exactly where the collector points
  // Without reading a line between cards.
  ShowcaseSpringDrawer = function ShowcaseSpringDrawer(
    properties: ShowcaseSpringDrawerProperties,
  ): JSX.Element {
    const flags = springDrawerTargetFlags(properties),
      contentProperties = springDrawerContentProperties(properties, flags);
    return (
      <div
        className={`showcase-spring-drawer${surfaceClassName(flags.isTargetSurface)}`}
        data-showcase-spring={properties.parentId}
        onDragOver={createSurfaceDragOver(properties)}
        onDrop={createSurfaceDrop(properties)}
      >
        <SpringDrawerTitle label={properties.label} />
        <SpringDrawerContent {...contentProperties} />
      </div>
    );
  };

export default ShowcaseSpringDrawer;
