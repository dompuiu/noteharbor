"use no memo";

import type { JSX } from "react";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";
import showcaseItemsGridContentModule from "./showcase-items-grid-content";
import useShowcaseReorder from "../lib/showcase-reorder";

type ShowcaseItemsGridProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridProperties"];

const { ShowcaseItemsGridContent } = showcaseItemsGridContentModule,
  useItemsGridReorder = function useItemsGridReorder({
    items,
    onDragState,
    onMove,
    onReorder,
    parent,
  }: ShowcaseItemsGridProperties): ShowcaseReorderController {
    return useShowcaseReorder({
      nodes: items,
      onDragState,
      onMove: (sourceId, parentId, position) => {
        void onMove(sourceId, parentId, position);
      },
      onReorder: (orderedIds) => {
        onReorder(parent?.id ?? undefined, orderedIds);
      },
    });
  },
  ShowcaseItemsGrid = function ShowcaseItemsGrid(
    properties: ShowcaseItemsGridProperties,
  ): JSX.Element {
    const {
        canDuplicate = false,
        catalogLayout = "labels",
        reorderEnabled = true,
      } = properties,
      reorder = useItemsGridReorder(properties);

    return (
      <ShowcaseItemsGridContent
        {...properties}
        canDuplicate={canDuplicate}
        catalogLayout={catalogLayout}
        reorder={reorder}
        reorderEnabled={reorderEnabled}
      />
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ShowcaseItemsGridProperties as ShowcaseItemsGridProps };

export default ShowcaseItemsGrid;
