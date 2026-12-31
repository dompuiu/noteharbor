/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Grid card renderers map catalog entries, notes, and groupings to their card components. */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import ShowcaseCatalogCard from "./showcase-catalog-card";
import ShowcaseGroupingCard from "./showcase-grouping-card";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";

type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type RenderArguments = ReorderableCellRender;
type CardRender = (render: RenderArguments) => JSX.Element;

const openGroupingHandlerSolid = function openGroupingHandlerSolid(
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
        <ShowcaseCatalogCard
          grip={renderArgumentsSolid.grip}
          layout={gridSolid().catalogLayout}
          menu={renderArgumentsSolid.menu}
          node={nodeSolid()}
          onOpenFinder={gridSolid().onOpenShell}
          onPresent={gridSolid().onPresent}
          onToggleOwned={gridSolid().onOwnershipToggle}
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
        <ShowcaseCatalogCard
          grip={renderArgumentsSolid.grip}
          layout={gridSolid().catalogLayout}
          menu={renderArgumentsSolid.menu}
          node={nodeSolid()}
          onOpenNote={gridSolid().onOpenNote}
          onOpenSiblings={gridSolid().onOpenSiblings}
          onPresent={gridSolid().onPresent}
          onToggleOwned={gridSolid().onOwnershipToggle}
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
