"use no memo";

import type DomainTypes from "../types/domain";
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

interface SpringRowCaptionProperties {
  readonly node: DomainTypes.ShowcaseNode;
}

interface SpringDrawerEmptyProperties {
  readonly emptyTarget: boolean;
}

const { showcaseNodeLabel, showcaseNodeTypeLabel } = showcaseTreeModule,
  {
    emptyClassName,
    groupingIntoClassName,
    isDrawerDragEvent,
    rowDropClassName,
    rowPlacement,
    rowSourceClassName,
  } = showcaseSpringDrawerHelpersModule,
  createIntoDragOver = function createIntoDragOver(
    node: DomainTypes.ShowcaseNode,
    onDragOverInto: SpringIntoControlProperties["onDragOverInto"],
  ): (event: unknown) => void {
    return (event): void => {
      if (isDrawerDragEvent(event)) {
        onDragOverInto?.(event, node.id);
      }
    };
  },
  createIntoDrop = function createIntoDrop(
    node: DomainTypes.ShowcaseNode,
    onDropInto: SpringIntoControlProperties["onDropInto"],
  ): (event: unknown) => void {
    return (event): void => {
      if (isDrawerDragEvent(event)) {
        onDropInto?.(event, node.id, { children: node.children });
      }
    };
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
        onDragOver={createIntoDragOver(node, onDragOverInto)}
        onDrop={createIntoDrop(node, onDropInto)}
      >
        Into
      </span>
    );
  },
  createRowDragOver = function createRowDragOver(
    properties: SpringDrawerRowProperties,
  ): (event: unknown) => void {
    const { items, node, onDragOverRow, parentId } = properties;
    return (event): void => {
      if (isDrawerDragEvent(event)) {
        onDragOverRow?.(event, node.id, { children: items, parentId });
      }
    };
  },
  createRowDrop = function createRowDrop(
    properties: SpringDrawerRowProperties,
  ): (event: unknown) => void {
    const { items, node, onDropRow, parentId } = properties;
    return (event): void => {
      if (isDrawerDragEvent(event)) {
        onDropRow?.(event, node.id, { children: items, parentId });
      }
    };
  },
  SpringRowCaption = function SpringRowCaption({
    node,
  }: SpringRowCaptionProperties): JSX.Element {
    return (
      <>
        <span className="showcase-spring-row-label">
          {showcaseNodeLabel(node)}
        </span>
        <span className="showcase-spring-row-type">
          {showcaseNodeTypeLabel(node)}
        </span>
      </>
    );
  },
  SpringRowInto = function SpringRowInto(
    properties: SpringDrawerRowProperties,
  ): JSX.Element | undefined {
    if (properties.node.node_type !== "grouping") {
      return undefined;
    }
    return (
      <SpringIntoControl
        drawerTarget={properties.drawerTarget}
        node={properties.node}
        onDragOverInto={properties.onDragOverInto}
        onDropInto={properties.onDropInto}
      />
    );
  },
  SpringDrawerRow = function SpringDrawerRow(
    properties: SpringDrawerRowProperties,
  ): JSX.Element {
    const placement = rowPlacement(
      properties.drawerTarget,
      properties.node,
      properties.parentId,
    );
    return (
      <li
        className={`showcase-spring-row${rowDropClassName(placement)}${rowSourceClassName(properties.draggedId, properties.node.id)}`}
        key={properties.node.id}
        onDragOver={createRowDragOver(properties)}
        onDrop={createRowDrop(properties)}
      >
        <SpringRowCaption node={properties.node} />
        <SpringRowInto {...properties} />
      </li>
    );
  },
  springRowProperties = function springRowProperties(
    properties: SpringDrawerContentProperties,
  ): Omit<SpringDrawerRowProperties, "node"> {
    return {
      draggedId: properties.draggedId,
      drawerTarget: properties.drawerTarget,
      items: properties.items,
      onDragOverInto: properties.onDragOverInto,
      onDragOverRow: properties.onDragOverRow,
      onDropInto: properties.onDropInto,
      onDropRow: properties.onDropRow,
      parentId: properties.parentId,
    };
  },
  renderSpringRow = function renderSpringRow(
    properties: SpringDrawerContentProperties,
    node: DomainTypes.ShowcaseNode,
  ): JSX.Element {
    return (
      <SpringDrawerRow
        {...springRowProperties(properties)}
        key={node.id}
        node={node}
      />
    );
  },
  SpringDrawerEmpty = function SpringDrawerEmpty({
    emptyTarget,
  }: SpringDrawerEmptyProperties): JSX.Element {
    return (
      <p className={`showcase-spring-empty${emptyClassName(emptyTarget)}`}>
        Empty — release to move the card inside
      </p>
    );
  },
  SpringDrawerContent = function SpringDrawerContent(
    properties: SpringDrawerContentProperties,
  ): JSX.Element {
    if (properties.empty) {
      return <SpringDrawerEmpty emptyTarget={properties.emptyTarget} />;
    }
    return (
      <ul className="showcase-spring-list">
        {properties.items.map((node) => {
          const returnValue = renderSpringRow(properties, node);
          return returnValue;
        })}
      </ul>
    );
  };

export default SpringDrawerContent;
