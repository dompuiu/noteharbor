"use no memo";

import { type JSX, memo, useMemo } from "react";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";
import showcaseItemsGridContentModule from "./showcase-items-grid-content";
import useShowcaseReorder from "../lib/showcase-reorder";

type ShowcaseItemsGridProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridProperties"];
type CellGrid = ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];

interface GridDefaults {
  readonly canDuplicate: boolean;
  readonly catalogLayout: string;
  readonly reorderEnabled: boolean;
}

const { ShowcaseItemsGridContent } = showcaseItemsGridContentModule,
  withGridDefaults = function withGridDefaults(
    properties: Readonly<ShowcaseItemsGridProperties>,
    defaults: Readonly<GridDefaults>,
  ): CellGrid {
    return { ...properties, ...defaults };
  },
  useItemsGridReorder = function useItemsGridReorder({
    items,
    onDragState,
    onMove,
    onReorder,
    parent,
  }: Readonly<ShowcaseItemsGridProperties>): ShowcaseReorderController {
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
  useCellGrid = function useCellGrid(
    properties: Readonly<ShowcaseItemsGridProperties>,
  ): CellGrid {
    const canDuplicate = properties.canDuplicate ?? false,
      catalogLayout = properties.catalogLayout ?? "labels",
      reorderEnabled = properties.reorderEnabled ?? true;
    return useMemo(() => {
      const returnValue = withGridDefaults(properties, {
        canDuplicate,
        catalogLayout,
        reorderEnabled,
      });
      return returnValue;
    }, [canDuplicate, catalogLayout, properties, reorderEnabled]);
  },
  ShowcaseItemsGridRender = function ShowcaseItemsGridRender(
    properties: ShowcaseItemsGridProperties,
  ): JSX.Element {
    const reorder = useItemsGridReorder(properties),
      grid = useCellGrid(properties);
    return <ShowcaseItemsGridContent grid={grid} reorder={reorder} />;
  },
  ShowcaseItemsGrid = memo(ShowcaseItemsGridRender);

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ShowcaseItemsGridProperties as ShowcaseItemsGridProps };

export default ShowcaseItemsGrid;
