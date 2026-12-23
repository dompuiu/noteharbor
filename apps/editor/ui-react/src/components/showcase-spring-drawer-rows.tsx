import type { JSX } from "react";
import type ShowcaseSpringDrawerTypes from "./showcase-spring-drawer-types";
import showcaseSpringDrawerHelpersModule from "./showcase-spring-drawer-helpers";
import showcaseTreeModule from "../lib/showcase-tree";

type SpringDrawerContentProperties =
  ShowcaseSpringDrawerTypes["springDrawerContentProperties"];
type SpringDrawerRowProperties =
  ShowcaseSpringDrawerTypes["springDrawerRowProperties"];
type SpringIntoControlProperties =
  ShowcaseSpringDrawerTypes["springIntoControlProperties"];

const { showcaseNodeLabel, showcaseNodeTypeLabel } = showcaseTreeModule,
  {
    emptyClassName,
    groupingIntoClassName,
    isDrawerDragEvent,
    rowDropClassName,
    rowPlacement,
    rowSourceClassName,
  } = showcaseSpringDrawerHelpersModule,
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
  };

export default SpringDrawerContent;
