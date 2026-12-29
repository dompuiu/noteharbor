/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Spring drawer rows render each direct child and its into-nesting drop target. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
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

const {
    showcaseNodeLabel: showcaseNodeLabelSolid,
    showcaseNodeTypeLabel: showcaseNodeTypeLabelSolid,
  } = showcaseTreeModule,
  {
    groupingIntoClassName: groupingIntoClassNameSolid,
    isDrawerDragEvent: isDrawerDragEventSolid,
    rowPlacement: rowPlacementSolid,
  } = showcaseSpringDrawerHelpersModule,
  SpringIntoControl = function SpringIntoControl(
    properties: SpringIntoControlProperties,
  ): JSX.Element {
    const intoClassNameSolid = (): string => {
      return `showcase-spring-into${groupingIntoClassNameSolid(
        properties.drawerTarget,
        properties.node.id,
      )}`;
    };
    return (
      <span
        class={intoClassNameSolid()}
        onDragOver={(event): void => {
          if (isDrawerDragEventSolid(event)) {
            properties.onDragOverInto?.(event, properties.node.id);
          }
        }}
        onDrop={(event): void => {
          if (isDrawerDragEventSolid(event)) {
            properties.onDropInto?.(event, properties.node.id, {
              children: properties.node.children,
            });
          }
        }}
      >
        Into
      </span>
    );
  },
  createRowDragOverSolid = function createRowDragOverSolid(
    propertiesSolid: SpringDrawerRowProperties,
  ): (eventSolid: unknown) => void {
    return (eventSolid): void => {
      if (isDrawerDragEventSolid(eventSolid)) {
        propertiesSolid.onDragOverRow?.(eventSolid, propertiesSolid.node.id, {
          children: propertiesSolid.items,
          parentId: propertiesSolid.parentId,
        });
      }
    };
  },
  createRowDropSolid = function createRowDropSolid(
    propertiesSolid: SpringDrawerRowProperties,
  ): (eventSolid: unknown) => void {
    return (eventSolid): void => {
      if (isDrawerDragEventSolid(eventSolid)) {
        propertiesSolid.onDropRow?.(eventSolid, propertiesSolid.node.id, {
          children: propertiesSolid.items,
          parentId: propertiesSolid.parentId,
        });
      }
    };
  },
  SpringRowCaption = function SpringRowCaption(
    properties: SpringRowCaptionProperties,
  ): JSX.Element {
    return (
      <>
        <span class="showcase-spring-row-label">
          {showcaseNodeLabelSolid(properties.node)}
        </span>
        <span class="showcase-spring-row-type">
          {showcaseNodeTypeLabelSolid(properties.node)}
        </span>
      </>
    );
  },
  SpringRowInto = function SpringRowInto(
    properties: SpringDrawerRowProperties,
  ): JSX.Element {
    return (
      <Show when={properties.node.node_type === "grouping"}>
        <SpringIntoControl
          drawerTarget={properties.drawerTarget}
          node={properties.node}
          onDragOverInto={properties.onDragOverInto}
          onDropInto={properties.onDropInto}
        />
      </Show>
    );
  },
  SpringDrawerRow = function SpringDrawerRow(
    properties: SpringDrawerRowProperties,
  ): JSX.Element {
    return (
      <li
        class={[
          "showcase-spring-row",
          {
            "showcase-spring-row--drop-after":
              rowPlacementSolid(
                properties.drawerTarget,
                properties.node,
                properties.parentId,
              ) === "after",
            "showcase-spring-row--drop-before":
              rowPlacementSolid(
                properties.drawerTarget,
                properties.node,
                properties.parentId,
              ) === "before",
            "showcase-spring-row--drop-into":
              rowPlacementSolid(
                properties.drawerTarget,
                properties.node,
                properties.parentId,
              ) === "into",
            "showcase-spring-row--source":
              properties.draggedId === properties.node.id,
          },
        ]}
        onDragOver={createRowDragOverSolid(properties)}
        onDrop={createRowDropSolid(properties)}
      >
        <SpringRowCaption node={properties.node} />
        <SpringRowInto {...properties} />
      </li>
    );
  },
  springRowPropertiesSolid = function springRowPropertiesSolid(
    propertiesSolid: SpringDrawerContentProperties,
  ): Omit<SpringDrawerRowProperties, "node"> {
    return {
      draggedId: propertiesSolid.draggedId,
      drawerTarget: propertiesSolid.drawerTarget,
      items: propertiesSolid.items,
      onDragOverInto: propertiesSolid.onDragOverInto,
      onDragOverRow: propertiesSolid.onDragOverRow,
      onDropInto: propertiesSolid.onDropInto,
      onDropRow: propertiesSolid.onDropRow,
      parentId: propertiesSolid.parentId,
    };
  },
  SpringDrawerEmpty = function SpringDrawerEmpty(
    properties: SpringDrawerEmptyProperties,
  ): JSX.Element {
    return (
      <p
        class={[
          "showcase-spring-empty",
          {
            "showcase-spring-empty--target": properties.emptyTarget,
          },
        ]}
      >
        Empty — release to move the card inside
      </p>
    );
  },
  SpringDrawerContent = function SpringDrawerContent(
    properties: SpringDrawerContentProperties,
  ): JSX.Element {
    return (
      <Show
        when={!properties.empty}
        fallback={<SpringDrawerEmpty emptyTarget={properties.emptyTarget} />}
      >
        <ul class="showcase-spring-list">
          <For each={properties.items} keyed={(nodeSolid) => nodeSolid.id}>
            {(nodeSolid) => {
              return (
                <SpringDrawerRow
                  {...springRowPropertiesSolid(properties)}
                  node={nodeSolid()}
                />
              );
            }}
          </For>
        </ul>
      </Show>
    );
  };

export default SpringDrawerContent;
