/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function -- Spring drawer owns its surface target state, title, and row content handoff. */
import type { ComponentProps } from "solid-js";
import type { JSX } from "@solidjs/web";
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
    isDrawerDragEvent: isDrawerDragEventSolid,
    isDrawerEmptyTarget: isDrawerEmptyTargetSolid,
    isSurfaceTarget: isSurfaceTargetSolid,
    surfaceClassName: surfaceClassNameSolid,
  } = showcaseSpringDrawerHelpersModule,
  springDrawerTargetFlagsSolid = function springDrawerTargetFlagsSolid(
    propertiesSolid: ShowcaseSpringDrawerProperties,
  ): SpringDrawerTargetFlags {
    const isEmptySolid = propertiesSolid.items.length === 0,
      isEmptyTargetSolid = isDrawerEmptyTargetSolid(
        isEmptySolid,
        propertiesSolid.drawerTarget,
        propertiesSolid.parentId,
      ),
      isTargetSurfaceSolid = isSurfaceTargetSolid(
        isEmptySolid,
        propertiesSolid.drawerTarget,
        propertiesSolid.parentId,
      );
    return {
      isEmpty: isEmptySolid,
      isEmptyTarget: isEmptyTargetSolid,
      isTargetSurface: isTargetSurfaceSolid,
    };
  },
  springDrawerContentPropertiesSolid =
    function springDrawerContentPropertiesSolid(
      propertiesSolid: ShowcaseSpringDrawerProperties,
      flagsSolid: SpringDrawerTargetFlags,
    ): SpringDrawerContentComponentProperties {
      return {
        draggedId: propertiesSolid.draggedId,
        drawerTarget: propertiesSolid.drawerTarget,
        empty: flagsSolid.isEmpty,
        emptyTarget: flagsSolid.isEmptyTarget,
        items: propertiesSolid.items,
        onDragOverInto: propertiesSolid.onDragOverInto,
        onDragOverRow: propertiesSolid.onDragOverRow,
        onDropInto: propertiesSolid.onDropInto,
        onDropRow: propertiesSolid.onDropRow,
        parentId: propertiesSolid.parentId,
      };
    },
  createSurfaceDragOverSolid = function createSurfaceDragOverSolid(
    propertiesSolid: ShowcaseSpringDrawerProperties,
  ): (eventSolid: unknown) => void {
    return (eventSolid): void => {
      if (isDrawerDragEventSolid(eventSolid)) {
        propertiesSolid.onDragOverSurface?.(eventSolid, {
          children: propertiesSolid.items,
        });
      }
    };
  },
  createSurfaceDropSolid = function createSurfaceDropSolid(
    propertiesSolid: ShowcaseSpringDrawerProperties,
  ): (eventSolid: unknown) => void {
    return (eventSolid): void => {
      if (isDrawerDragEventSolid(eventSolid)) {
        propertiesSolid.onDropSurface?.(eventSolid, {
          children: propertiesSolid.items,
        });
      }
    };
  },
  SpringDrawerTitle = function SpringDrawerTitle(
    properties: SpringDrawerTitleProperties,
  ): JSX.Element {
    return (
      <p class="showcase-spring-title">
        <span>Inside</span>
        <span class="showcase-spring-name">{properties.label}</span>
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
    const flagsSolid = (): SpringDrawerTargetFlags =>
        springDrawerTargetFlagsSolid(properties),
      contentSolid = (): SpringDrawerContentComponentProperties =>
        springDrawerContentPropertiesSolid(properties, flagsSolid()),
      drawerClassNameSolid = (): string => {
        return `showcase-spring-drawer${surfaceClassNameSolid(
          flagsSolid().isTargetSurface,
        )}`;
      };
    return (
      <div
        class={drawerClassNameSolid()}
        data-showcase-spring={properties.parentId}
        onDragOver={createSurfaceDragOverSolid(properties)}
        onDrop={createSurfaceDropSolid(properties)}
      >
        <SpringDrawerTitle label={properties.label} />
        <SpringDrawerContent {...contentSolid()} />
      </div>
    );
  };

export default ShowcaseSpringDrawer;
