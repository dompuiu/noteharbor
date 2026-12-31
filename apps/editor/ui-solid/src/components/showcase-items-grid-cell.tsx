/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Grid cell dispatches one Showcase node to its catalog, note, or grouping card cell with its reorder surface. */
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
type ShowcaseNodeMenuFlags = ShowcaseItemsGridTypes["ShowcaseNodeMenuFlags"];
type ReorderActions = ShowcaseItemsGridTypes["ReorderActions"];
type ReorderDrawerTarget = ShowcaseItemsGridTypes["ReorderDrawerTarget"];
type ReorderableCellProperties = ComponentProps<typeof ShowcaseReorderableCell>;
type ReorderableCellAttributes = Omit<ReorderableCellProperties, "children">;
type CardRender = ReturnType<typeof renderCatalogEntryCard>;
type GridCellKind = "catalog" | "grouping" | "note";

interface ShowcaseItemCellProperties {
  readonly cell: () => ReorderableCellAttributes;
  readonly renderCard: CardRender;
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
  CATALOG_MENU_FLAGS = { isShell: true },
  NOTE_MENU_FLAGS = {},
  GROUPING_MENU_FLAGS = { isGrouping: true },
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
  cellMenuForSolid = function cellMenuForSolid(
    propertiesSolid: Readonly<ShowcaseGridItemProperties>,
    flagsSolid: ShowcaseNodeMenuFlags,
  ): () => JSX.Element {
    const previous: {
      flags?: ShowcaseNodeMenuFlags;
      grid?: ShowcaseCellGridProperties;
      menu?: JSX.Element;
      node?: DomainTypes.ShowcaseNode;
    } = {};
    return createMemo((): JSX.Element => {
      const gridSolid = propertiesSolid.grid,
        nodeSolid = propertiesSolid.node;
      if (
        previous.menu !== undefined &&
        previous.flags === flagsSolid &&
        previous.grid === gridSolid &&
        previous.node === nodeSolid
      ) {
        return previous.menu;
      }
      previous.flags = flagsSolid;
      previous.grid = gridSolid;
      previous.node = nodeSolid;
      previous.menu = showcaseNodeMenu(gridSolid, nodeSolid, flagsSolid);
      return previous.menu;
    });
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
      <ShowcaseReorderableCell
        container={properties.cell().container}
        drawer={properties.cell().drawer}
        embedded={properties.cell().embedded}
        label={properties.cell().label}
        menu={properties.cell().menu}
        nodeId={properties.cell().nodeId}
        reorder={properties.cell().reorder}
        springing={properties.cell().springing}
        targetChildren={properties.cell().targetChildren}
        title={properties.cell().title}
      >
        {properties.renderCard}
      </ShowcaseReorderableCell>
    );
  },
  itemCellForSolid = function itemCellForSolid(
    propertiesSolid: Readonly<ShowcaseGridItemProperties>,
    flagsSolid: ShowcaseNodeMenuFlags,
    renderCardSolid: CardRender,
  ): JSX.Element {
    const menu = cellMenuForSolid(propertiesSolid, flagsSolid),
      cellSolid = createMemo((): ReorderableCellAttributes => {
        const gridSolid = propertiesSolid.grid,
          nodeSolid = propertiesSolid.node;
        return itemCellProperties({
          label: showcaseNodeLabel(nodeSolid),
          menu: menu(),
          node: nodeSolid,
          reorder: cellReorderFor(
            gridSolid,
            cellReorderOptions(propertiesSolid),
          ),
        });
      });
    return (
      <ShowcaseItemCell cell={() => cellSolid()} renderCard={renderCardSolid} />
    );
  },
  ShowcaseCatalogCell = function ShowcaseCatalogCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    return itemCellForSolid(
      properties,
      CATALOG_MENU_FLAGS,
      renderCatalogEntryCard(
        () => properties.grid,
        () => properties.node,
      ),
    );
  },
  ShowcaseNoteCell = function ShowcaseNoteCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    return itemCellForSolid(
      properties,
      NOTE_MENU_FLAGS,
      renderNoteCard(
        () => properties.grid,
        () => properties.node,
      ),
    );
  },
  ShowcaseGroupingCell = function ShowcaseGroupingCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    const drawer = drawerElementForSolid(properties),
      menu = cellMenuForSolid(properties, GROUPING_MENU_FLAGS),
      cellSolid = createMemo((): ReorderableCellAttributes => {
        const gridSolid = properties.grid,
          isSpringingSolid = properties.isSpringing,
          nodeSolid = properties.node;
        return groupingCellProperties({
          drawer,
          isSpringing: isSpringingSolid,
          label: nodeSolid.name,
          menu: menu(),
          node: nodeSolid,
          reorder: cellReorderFor(gridSolid, cellReorderOptions(properties)),
        });
      }),
      renderCardSolid = renderGroupingCard(
        () => properties.grid,
        () => properties.node,
        () => properties.isSpringing,
      );
    return (
      <ShowcaseItemCell cell={() => cellSolid()} renderCard={renderCardSolid} />
    );
  },
  gridCellKindForSolid = function gridCellKindForSolid(
    propertiesSolid: Readonly<ShowcaseGridItemProperties>,
  ): GridCellKind | undefined {
    if (isCatalogEntry(propertiesSolid.node)) {
      return "catalog";
    }
    if (propertiesSolid.node.node_type === "grouping") {
      return "grouping";
    }
    if (propertiesSolid.node.node_type === "note") {
      return "note";
    }
    return undefined;
  },
  renderGridCellSolid = function renderGridCellSolid(
    properties: Readonly<ShowcaseGridItemProperties>,
    cellKindSolid: GridCellKind,
  ): JSX.Element {
    if (cellKindSolid === "catalog") {
      return (
        <ShowcaseCatalogCell
          actions={properties.actions}
          drawerDraggedId={properties.drawerDraggedId}
          drawerTarget={properties.drawerTarget}
          dropPlacement={properties.dropPlacement}
          grid={properties.grid}
          isDragged={properties.isDragged}
          isDrawerOpen={properties.isDrawerOpen}
          isSpringing={properties.isSpringing}
          node={properties.node}
        />
      );
    }
    if (cellKindSolid === "grouping") {
      return (
        <ShowcaseGroupingCell
          actions={properties.actions}
          drawerDraggedId={properties.drawerDraggedId}
          drawerTarget={properties.drawerTarget}
          dropPlacement={properties.dropPlacement}
          grid={properties.grid}
          isDragged={properties.isDragged}
          isDrawerOpen={properties.isDrawerOpen}
          isSpringing={properties.isSpringing}
          node={properties.node}
        />
      );
    }
    return (
      <ShowcaseNoteCell
        actions={properties.actions}
        drawerDraggedId={properties.drawerDraggedId}
        drawerTarget={properties.drawerTarget}
        dropPlacement={properties.dropPlacement}
        grid={properties.grid}
        isDragged={properties.isDragged}
        isDrawerOpen={properties.isDrawerOpen}
        isSpringing={properties.isSpringing}
        node={properties.node}
      />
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
      <Show keyed when={gridCellKindForSolid(properties)}>
        {(kindSolid) => renderGridCellSolid(properties, kindSolid)}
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
