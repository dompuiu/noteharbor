/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-spring-drawer-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type DomainTypes from "../types/domain";

type DrawerPlacement = "before" | "after" | "into";

interface DrawerTarget {
  readonly childId: number | undefined;
  readonly parentId: number | undefined;
  readonly placement: DrawerPlacement;
}

interface DrawerRowOptions {
  readonly parentId: number | undefined;
  readonly children: readonly DomainTypes.ShowcaseNode[];
}

interface DrawerSurfaceOptions {
  readonly children?: readonly DomainTypes.ShowcaseNode[];
}

interface ShowcaseSpringDrawerProperties {
  readonly drawerTarget: DrawerTarget | undefined;
  readonly draggedId: number | undefined;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly label: string | undefined;
  readonly onDragOverSurface?: (
    event: LockedDOMDragEvent,
    /* jscpd:ignore-end */
    options?: DrawerSurfaceOptions,
  ) => void;
  readonly onDragOverInto?: (event: LockedDOMDragEvent, nodeId: number) => void;
  readonly onDragOverRow?: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly onDropSurface?: (
    event: LockedDOMDragEvent,
    options?: DrawerSurfaceOptions,
  ) => void;
  readonly onDropInto?: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
  readonly onDropRow?: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly parentId: number;
}

interface DrawerItemProperties {
  readonly draggedId: number | undefined;
  readonly drawerTarget: DrawerTarget | undefined;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly onDragOverInto?: (event: LockedDOMDragEvent, nodeId: number) => void;
  readonly onDragOverRow?: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly onDropInto?: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
  readonly onDropRow?: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly parentId: number;
}

interface SpringDrawerContentProperties extends DrawerItemProperties {
  readonly empty: boolean;
  readonly emptyTarget: boolean;
}

interface SpringDrawerRowProperties extends DrawerItemProperties {
  readonly node: DomainTypes.ShowcaseNode;
}

interface SpringIntoControlProperties {
  readonly drawerTarget: DrawerTarget | undefined;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onDragOverInto?: (event: LockedDOMDragEvent, nodeId: number) => void;
  readonly onDropInto?: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
}

export default interface ShowcaseSpringDrawerTypes {
  readonly drawerItemProperties: DrawerItemProperties;
  readonly drawerPlacement: DrawerPlacement;
  readonly drawerRowOptions: DrawerRowOptions;
  readonly drawerSurfaceOptions: DrawerSurfaceOptions;
  readonly drawerTarget: DrawerTarget;
  readonly showcaseSpringDrawerProperties: ShowcaseSpringDrawerProperties;
  readonly springDrawerContentProperties: SpringDrawerContentProperties;
  readonly springDrawerRowProperties: SpringDrawerRowProperties;
  readonly springIntoControlProperties: SpringIntoControlProperties;
}
