"use no memo";

import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseCatalogCard from "./showcase-catalog-card";
import ShowcaseGroupingCard from "./showcase-grouping-card";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";

type ShowcaseItemsGridContentProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridContentProperties"];
type ShowcaseCardContentProperties =
  ShowcaseItemsGridTypes["ShowcaseCardContentProperties"];
type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type RenderArguments = ReorderableCellRender;
type CardRender = (render: RenderArguments) => JSX.Element;

const ShowcaseCatalogEntryCard = function ShowcaseCatalogEntryCard({
    grid,
    grip,
    menu,
    node,
  }: ShowcaseCardContentProperties): JSX.Element {
    return (
      <ShowcaseCatalogCard
        grip={grip}
        layout={grid.catalogLayout}
        menu={menu}
        node={node}
        onOpenFinder={grid.onOpenShell}
        onPresent={grid.onPresent}
        onToggleOwned={grid.onOwnershipToggle}
      />
    );
  },
  ShowcaseNoteCard = function ShowcaseNoteCard({
    grid,
    grip,
    menu,
    node,
  }: ShowcaseCardContentProperties): JSX.Element {
    return (
      <ShowcaseCatalogCard
        grip={grip}
        layout={grid.catalogLayout}
        menu={menu}
        node={node}
        onOpenNote={grid.onOpenNote}
        onOpenSiblings={grid.onOpenSiblings}
        onPresent={grid.onPresent}
        onToggleOwned={grid.onOwnershipToggle}
      />
    );
  },
  openGroupingHandler = function openGroupingHandler(
    grid: ShowcaseItemsGridContentProperties,
    node: DomainTypes.ShowcaseNode,
  ): () => void {
    return () => {
      grid.onOpenGrouping(node);
    };
  },
  renderCatalogEntryCard = function renderCatalogEntryCard(
    grid: ShowcaseItemsGridContentProperties,
    node: DomainTypes.ShowcaseNode,
  ): CardRender {
    return function renderCatalogCell({
      grip,
      menu,
    }: RenderArguments): JSX.Element {
      const returnValue = (
        <ShowcaseCatalogEntryCard
          grid={grid}
          grip={grip}
          menu={menu}
          node={node}
        />
      );
      return returnValue;
    };
  },
  renderNoteCard = function renderNoteCard(
    grid: ShowcaseItemsGridContentProperties,
    node: DomainTypes.ShowcaseNode,
  ): CardRender {
    return function renderNoteCell({
      grip,
      menu,
    }: RenderArguments): JSX.Element {
      const returnValue = (
        <ShowcaseNoteCard grid={grid} grip={grip} menu={menu} node={node} />
      );
      return returnValue;
    };
  },
  renderGroupingCard = function renderGroupingCard(
    grid: ShowcaseItemsGridContentProperties,
    node: DomainTypes.ShowcaseNode,
    isSpringing: boolean,
  ): CardRender {
    return function renderCell(renderArguments: RenderArguments): JSX.Element {
      const { grip, menu } = renderArguments,
        returnValue = (
          <ShowcaseGroupingCard
            grip={grip}
            layout={grid.catalogLayout}
            menu={menu}
            node={node}
            onOpen={openGroupingHandler(grid, node)}
            springing={isSpringing}
          />
        );
      return returnValue;
    };
  },
  showcaseItemsGridCardsModule = {
    renderCatalogEntryCard,
    renderGroupingCard,
    renderNoteCard,
  };

export default showcaseItemsGridCardsModule;
