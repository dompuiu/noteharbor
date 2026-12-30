/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Grid cell dispatches one Showcase node to its catalog, note, or grouping card cell. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show, type ComponentProps, createEffect, createMemo } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";
import ShowcaseReorderableCell from "./showcase-reorderable-cell";
import ShowcaseSpringDrawer from "./showcase-spring-drawer";
import showcaseItemsGridActionsModule from "./showcase-items-grid-actions";
import showcaseItemsGridCardsModule from "./showcase-items-grid-cards";
import showcaseItemsGridItemModule from "./showcase-items-grid-item";
import showcaseItemsGridMenuModule from "./showcase-items-grid-menu";
import performanceRowsModule from "../lib/performance-rows";

type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseGridItemProperties =
  ShowcaseItemsGridTypes["ShowcaseGridItemProperties"];
type ReorderActions = ShowcaseItemsGridTypes["ReorderActions"];
type ReorderDrawerTarget = ShowcaseItemsGridTypes["ReorderDrawerTarget"];
type ReorderableCellProperties = ComponentProps<typeof ShowcaseReorderableCell>;
type ReorderableCellAttributes = Omit<ReorderableCellProperties, "children">;

interface ShowcaseItemCellProperties {
  readonly cell: ReorderableCellAttributes;
  readonly children: ReorderableCellProperties["children"];
}

interface ShowcaseNodeDrawerProperties {
  readonly actions: ReorderActions;
  readonly draggedId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly node: DomainTypes.ShowcaseNode;
}

interface GridItemListOptions {
  readonly actions: ReorderActions;
  readonly grid: ShowcaseCellGridProperties;
  readonly reorder: ShowcaseReorderController;
}
/* jscpd:ignore-end */

const { isCatalogEntry, isContainer, showcaseNodeLabel } =
    showcaseItemsGridActionsModule,
  { renderCatalogEntryCard, renderGroupingCard, renderNoteCard } =
    showcaseItemsGridCardsModule,
  {
    cellReorderFor,
    cellReorderOptions,
    gridItemProperties,
    groupingCellProperties,
    itemCellProperties,
    springDrawerProperties,
  } = showcaseItemsGridItemModule,
  { showcaseNodeMenu } = showcaseItemsGridMenuModule,
  ShowcaseNodeDrawer = function ShowcaseNodeDrawer(
    properties: Readonly<ShowcaseNodeDrawerProperties>,
  ): JSX.Element {
    return (
      <Show when={isContainer(properties.node)}>
        <ShowcaseSpringDrawer
          {...springDrawerProperties({
            actions: properties.actions,
            draggedId: properties.draggedId,
            drawerTarget: properties.drawerTarget,
            node: properties.node,
          })}
        />
      </Show>
    );
  },
  drawerElementForSolid = function drawerElementForSolid(
    propertiesSolid: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    return (
      <Show
        when={propertiesSolid.isDrawerOpen && isContainer(propertiesSolid.node)}
      >
        <ShowcaseNodeDrawer
          actions={propertiesSolid.actions}
          draggedId={propertiesSolid.drawerDraggedId}
          drawerTarget={propertiesSolid.drawerTarget}
          node={propertiesSolid.node}
        />
      </Show>
    );
  },
  ShowcaseItemCell = function ShowcaseItemCell(
    properties: ShowcaseItemCellProperties,
  ): JSX.Element {
    return (
      <ShowcaseReorderableCell {...properties.cell}>
        {properties.children}
      </ShowcaseReorderableCell>
    );
  },
  ShowcaseCatalogCell = function ShowcaseCatalogCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    const cellSolid = createMemo((): ReorderableCellAttributes => {
      const gridSolid = properties.grid,
        nodeSolid = properties.node;
      return itemCellProperties({
        label: showcaseNodeLabel(nodeSolid),
        menu: showcaseNodeMenu(gridSolid, nodeSolid, { isShell: true }),
        node: nodeSolid,
        reorder: cellReorderFor(gridSolid, cellReorderOptions(properties)),
      });
    });
    const renderCardSolid = renderCatalogEntryCard(
      () => properties.grid,
      () => properties.node,
    );
    return (
      <ShowcaseItemCell cell={cellSolid()}>{renderCardSolid}</ShowcaseItemCell>
    );
  },
  ShowcaseNoteCell = function ShowcaseNoteCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    const cellSolid = createMemo((): ReorderableCellAttributes => {
      const gridSolid = properties.grid,
        nodeSolid = properties.node;
      return itemCellProperties({
        label: showcaseNodeLabel(nodeSolid),
        menu: showcaseNodeMenu(gridSolid, nodeSolid, {}),
        node: nodeSolid,
        reorder: cellReorderFor(gridSolid, cellReorderOptions(properties)),
      });
    });
    const renderCardSolid = renderNoteCard(
      () => properties.grid,
      () => properties.node,
    );
    return (
      <ShowcaseItemCell cell={cellSolid()}>{renderCardSolid}</ShowcaseItemCell>
    );
  },
  ShowcaseGroupingCell = function ShowcaseGroupingCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    const cellSolid = createMemo((): ReorderableCellAttributes => {
      const gridSolid = properties.grid,
        isSpringingSolid = properties.isSpringing,
        nodeSolid = properties.node;
      return groupingCellProperties({
        drawer: drawerElementForSolid(properties),
        isSpringing: isSpringingSolid,
        label: nodeSolid.name,
        menu: showcaseNodeMenu(gridSolid, nodeSolid, { isGrouping: true }),
        node: nodeSolid,
        reorder: cellReorderFor(gridSolid, cellReorderOptions(properties)),
      });
    });
    const renderCardSolid = renderGroupingCard(
      () => properties.grid,
      () => properties.node,
      () => properties.isSpringing,
    );
    return (
      <ShowcaseItemCell cell={cellSolid()}>{renderCardSolid}</ShowcaseItemCell>
    );
  },
  ShowcaseGridItemComponent = function ShowcaseGridItemComponent(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    if (
      import.meta.env.DEV &&
      performanceRowsModule.hasPerformanceReportingHook()
    ) {
      const renderSignature = createMemo((): ShowcaseGridItemProperties => {
        return {
          actions: properties.actions,
          drawerDraggedId: properties.drawerDraggedId,
          drawerTarget: properties.drawerTarget,
          dropPlacement: properties.dropPlacement,
          grid: properties.grid,
          isDragged: properties.isDragged,
          isDrawerOpen: properties.isDrawerOpen,
          isSpringing: properties.isSpringing,
          node: properties.node,
        };
      });
      createEffect(
        () => renderSignature(),
        (signature: Readonly<ShowcaseGridItemProperties>): void => {
          performanceRowsModule.reportPerformanceRow(signature.node.id);
        },
      );
    }
    return (
      <Show
        when={isCatalogEntry(properties.node)}
        fallback={
          <Show
            when={properties.node.node_type === "grouping"}
            fallback={
              <Show when={properties.node.node_type === "note"}>
                <ShowcaseNoteCell {...properties} />
              </Show>
            }
          >
            <ShowcaseGroupingCell {...properties} />
          </Show>
        }
      >
        <ShowcaseCatalogCell {...properties} />
      </Show>
    );
  },
  renderGridItemSolid = function renderGridItemSolid(
    optionsSolid: Readonly<GridItemListOptions>,
  ): (itemSolid: DomainTypes.ShowcaseNode) => JSX.Element {
    return function renderItemSolid(
      itemSolid: DomainTypes.ShowcaseNode,
    ): JSX.Element {
      return (
        <ShowcaseGridItemComponent
          {...gridItemProperties({
            actions: optionsSolid.actions,
            grid: optionsSolid.grid,
            node: itemSolid,
            reorder: optionsSolid.reorder,
          })}
        />
      );
    };
  },
  showcaseItemsGridCellModule = {
    ShowcaseGridItem: ShowcaseGridItemComponent,
    renderGridItem: renderGridItemSolid,
  };

export default showcaseItemsGridCellModule;
