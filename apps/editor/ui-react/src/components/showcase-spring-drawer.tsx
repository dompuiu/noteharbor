import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import showcaseTreeModule from "../lib/showcase-tree";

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
    event: LockedReactDragEvent<LockedHTMLElement>,
    options?: DrawerSurfaceOptions,
  ) => void;
  readonly onDragOverInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly onDragOverRow?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly onDropSurface?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    options?: DrawerSurfaceOptions,
  ) => void;
  readonly onDropInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
  readonly onDropRow?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly parentId: number;
}

interface SpringDrawerContentProperties {
  readonly draggedId: number | undefined;
  readonly drawerTarget: DrawerTarget | undefined;
  readonly empty: boolean;
  readonly emptyTarget: boolean;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly onDragOverInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly onDragOverRow?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly onDropInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
  readonly onDropRow?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly parentId: number;
}

interface SpringDrawerRowProperties {
  readonly draggedId: number | undefined;
  readonly drawerTarget: DrawerTarget | undefined;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly node: DomainTypes.ShowcaseNode;
  readonly onDragOverInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly onDragOverRow?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly onDropInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
  readonly onDropRow?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerRowOptions,
  ) => void;
  readonly parentId: number;
}

interface SpringIntoControlProperties {
  readonly drawerTarget: DrawerTarget | undefined;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onDragOverInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly onDropInto?: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options: DrawerSurfaceOptions,
  ) => void;
}

const { showcaseNodeLabel, showcaseNodeTypeLabel } = showcaseTreeModule,
  isDrawerDragEvent = function isDrawerDragEvent(
    value: unknown,
  ): value is LockedReactDragEvent<LockedHTMLElement> {
    return (
      value != undefined &&
      typeof value === "object" &&
      "preventDefault" in value &&
      "stopPropagation" in value &&
      "dataTransfer" in value
    );
  },
  isDrawerEmptyTarget = function isDrawerEmptyTarget(
    isEmpty: boolean,
    drawerTarget: DrawerTarget | undefined,
    parentId: number,
  ): boolean {
    if (!isEmpty || !drawerTarget) {
      return false;
    }
    return (
      drawerTarget.parentId === parentId && drawerTarget.placement === "into"
    );
  },
  isSurfaceTarget = function isSurfaceTarget(
    isEmpty: boolean,
    drawerTarget: DrawerTarget | undefined,
    parentId: number,
  ): boolean {
    return (
      !isEmpty &&
      drawerTarget?.childId == undefined &&
      drawerTarget?.parentId === parentId &&
      drawerTarget.placement === "into"
    );
  },
  surfaceClassName = function surfaceClassName(isTarget: boolean): string {
    if (isTarget) {
      return " showcase-spring-drawer--target";
    }
    return "";
  },
  emptyClassName = function emptyClassName(isTarget: boolean): string {
    if (isTarget) {
      return " showcase-spring-empty--target";
    }
    return "";
  },
  rowPlacement = function rowPlacement(
    drawerTarget: DrawerTarget | undefined,
    node: DomainTypes.ShowcaseNode,
    parentId: number,
  ): DrawerPlacement | undefined {
    if (
      drawerTarget?.childId === node.id &&
      drawerTarget.parentId === parentId
    ) {
      return drawerTarget.placement;
    }
    return undefined;
  },
  rowDropClassName = function rowDropClassName(
    placement: DrawerPlacement | undefined,
  ): string {
    if (placement) {
      return ` showcase-spring-row--drop-${placement}`;
    }
    return "";
  },
  rowSourceClassName = function rowSourceClassName(
    draggedId: number | undefined,
    nodeId: number,
  ): string {
    if (nodeId === draggedId) {
      return " showcase-spring-row--source";
    }
    return "";
  },
  groupingIntoClassName = function groupingIntoClassName(
    drawerTarget: DrawerTarget | undefined,
    nodeId: number,
  ): string {
    if (
      drawerTarget?.parentId === nodeId &&
      drawerTarget.placement === "into"
    ) {
      return " showcase-spring-into--target";
    }
    return "";
  },
  SpringIntoControl = function SpringIntoControl({
    drawerTarget,
    node,
    onDragOverInto,
    onDropInto,
  }: SpringIntoControlProperties): JSX.Element {
    return (
      <span
        className={`showcase-spring-into${groupingIntoClassName(drawerTarget, node.id)}`}
        onDragOver={(event: unknown): void => {
          if (isDrawerDragEvent(event)) {
            onDragOverInto?.(event, node.id);
          }
        }}
        onDrop={(event: unknown): void => {
          if (isDrawerDragEvent(event)) {
            onDropInto?.(event, node.id, { children: node.children });
          }
        }}
      >
        Into
      </span>
    );
  },
  SpringDrawerRow = function SpringDrawerRow({
    draggedId,
    drawerTarget,
    items,
    node,
    onDragOverInto,
    onDragOverRow,
    onDropInto,
    onDropRow,
    parentId,
  }: SpringDrawerRowProperties): JSX.Element {
    const placement = rowPlacement(drawerTarget, node, parentId);

    return (
      <li
        className={`showcase-spring-row${rowDropClassName(placement)}${rowSourceClassName(draggedId, node.id)}`}
        key={node.id}
        onDragOver={(event: unknown): void => {
          if (isDrawerDragEvent(event)) {
            onDragOverRow?.(event, node.id, { children: items, parentId });
          }
        }}
        onDrop={(event: unknown): void => {
          if (isDrawerDragEvent(event)) {
            onDropRow?.(event, node.id, { children: items, parentId });
          }
        }}
      >
        <span className="showcase-spring-row-label">
          {showcaseNodeLabel(node)}
        </span>
        {node.node_type === "grouping" && (
          <SpringIntoControl
            drawerTarget={drawerTarget}
            node={node}
            onDragOverInto={onDragOverInto}
            onDropInto={onDropInto}
          />
        )}
        <span className="showcase-spring-row-type">
          {showcaseNodeTypeLabel(node)}
        </span>
      </li>
    );
  },
  SpringDrawerContent = function SpringDrawerContent({
    draggedId,
    drawerTarget,
    empty,
    emptyTarget,
    items,
    onDragOverInto,
    onDragOverRow,
    onDropInto,
    onDropRow,
    parentId,
  }: SpringDrawerContentProperties): JSX.Element {
    if (empty) {
      return (
        <p className={`showcase-spring-empty${emptyClassName(emptyTarget)}`}>
          Empty — release to move the card inside
        </p>
      );
    }
    return (
      <ul className="showcase-spring-list">
        {items.map((node) => {
          const returnValue = (
            <SpringDrawerRow
              draggedId={draggedId}
              drawerTarget={drawerTarget}
              items={items}
              key={node.id}
              node={node}
              onDragOverInto={onDragOverInto}
              onDragOverRow={onDragOverRow}
              onDropInto={onDropInto}
              onDropRow={onDropRow}
              parentId={parentId}
            />
          );
          return returnValue;
        })}
      </ul>
    );
  },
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
