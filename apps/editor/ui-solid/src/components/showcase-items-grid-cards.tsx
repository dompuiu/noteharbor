/* oxlint-disable eslint/sort-imports -- Grid card renderers map catalog entries, notes, and groupings to their card components. */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import ShowcaseCatalogCard from "./showcase-catalog-card";
import ShowcaseGroupingCard from "./showcase-grouping-card";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";

type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseCardContentProperties =
  ShowcaseItemsGridTypes["ShowcaseCardContentProperties"];
type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type RenderArguments = ReorderableCellRender;
type CardRender = (render: RenderArguments) => JSX.Element;

const ShowcaseCatalogEntryCard = function ShowcaseCatalogEntryCard(
    properties: ShowcaseCardContentProperties,
  ): JSX.Element {
    return (
      <ShowcaseCatalogCard
        grip={properties.grip}
        layout={properties.grid.catalogLayout}
        menu={properties.menu}
        node={properties.node}
        onOpenFinder={properties.grid.onOpenShell}
        onPresent={properties.grid.onPresent}
        onToggleOwned={properties.grid.onOwnershipToggle}
      />
    );
  },
  ShowcaseNoteCard = function ShowcaseNoteCard(
    properties: ShowcaseCardContentProperties,
  ): JSX.Element {
    return (
      <ShowcaseCatalogCard
        grip={properties.grip}
        layout={properties.grid.catalogLayout}
        menu={properties.menu}
        node={properties.node}
        onOpenNote={properties.grid.onOpenNote}
        onOpenSiblings={properties.grid.onOpenSiblings}
        onPresent={properties.grid.onPresent}
        onToggleOwned={properties.grid.onOwnershipToggle}
      />
    );
  },
  openGroupingHandlerSolid = function openGroupingHandlerSolid(
    gridSolid: () => ShowcaseCellGridProperties,
    nodeSolid: () => DomainTypes.ShowcaseNode,
  ): () => void {
    return (): void => {
      gridSolid().onOpenGrouping(nodeSolid());
    };
  },
  renderCatalogEntryCardSolid = function renderCatalogEntryCardSolid(
    gridSolid: () => ShowcaseCellGridProperties,
    nodeSolid: () => DomainTypes.ShowcaseNode,
  ): CardRender {
    return function renderCatalogCellSolid(
      renderArgumentsSolid: RenderArguments,
    ): JSX.Element {
      return (
        <ShowcaseCatalogEntryCard
          grid={gridSolid()}
          grip={renderArgumentsSolid.grip}
          menu={renderArgumentsSolid.menu}
          node={nodeSolid()}
        />
      );
    };
  },
  renderNoteCardSolid = function renderNoteCardSolid(
    gridSolid: () => ShowcaseCellGridProperties,
    nodeSolid: () => DomainTypes.ShowcaseNode,
  ): CardRender {
    return function renderNoteCellSolid(
      renderArgumentsSolid: RenderArguments,
    ): JSX.Element {
      return (
        <ShowcaseNoteCard
          grid={gridSolid()}
          grip={renderArgumentsSolid.grip}
          menu={renderArgumentsSolid.menu}
          node={nodeSolid()}
        />
      );
    };
  },
  renderGroupingCardSolid = function renderGroupingCardSolid(
    gridSolid: () => ShowcaseCellGridProperties,
    nodeSolid: () => DomainTypes.ShowcaseNode,
    isSpringingSolid: () => boolean,
  ): CardRender {
    return function renderCellSolid(
      renderArgumentsSolid: RenderArguments,
    ): JSX.Element {
      return (
        <ShowcaseGroupingCard
          grip={renderArgumentsSolid.grip}
          layout={gridSolid().catalogLayout}
          menu={renderArgumentsSolid.menu}
          node={nodeSolid()}
          onOpen={openGroupingHandlerSolid(gridSolid, nodeSolid)}
          springing={isSpringingSolid()}
        />
      );
    };
  },
  showcaseItemsGridCardsModule = {
    renderCatalogEntryCard: renderCatalogEntryCardSolid,
    renderGroupingCard: renderGroupingCardSolid,
    renderNoteCard: renderNoteCardSolid,
  };

export default showcaseItemsGridCardsModule;
