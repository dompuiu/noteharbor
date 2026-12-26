"use no memo";

import { type ComponentProps, type JSX, memo } from "react";
import ShowcaseItemsGrid, {
  type ShowcaseItemsGridProps as ShowcaseItemsGridProperties,
} from "./showcase-items-grid";
import type { CardFilterOption } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import ShowcaseBreadcrumb from "./showcase-breadcrumb";
import ShowcaseCategorySection from "./showcase-category-section";
import ShowcaseCategoryTile from "./showcase-category-tile";

interface ShowcaseCanvasProperties {
  readonly activeFilter: CardFilterOption;
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly displayPath: readonly DomainTypes.ShowcaseNode[];
  readonly filterEmpty: boolean;
  readonly filteredDisplayChildren: readonly DomainTypes.ShowcaseNode[];
  readonly gridProps: Readonly<
    Omit<ShowcaseItemsGridProperties, "parent" | "items">
  >;
  readonly isRootExpanded: boolean;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly showcaseName: string;
  readonly showEmpty: boolean;
  readonly onNavigate: (targetIndex: number) => void;
  readonly onOpenAddCategory: () => void;
  readonly onShowAllCards: () => void;
  readonly onMoveCategory: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => void;
  readonly onRename: (node: DomainTypes.ShowcaseNode) => void;
}

interface FilterEmptyStateProperties {
  readonly activeFilter: CardFilterOption;
  readonly onShowAllCards: () => void;
}

interface ShowAllCardsButtonProperties {
  readonly onShowAllCards: () => void;
}

type CategorySectionProperties = ComponentProps<typeof ShowcaseCategorySection>;

const ShowAllCardsButton = function ShowAllCardsButton(
    properties: ShowAllCardsButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="button"
        onClick={properties.onShowAllCards}
        type="button"
      >
        Show all cards
      </button>
    );
  },
  EmptyShowcaseInvite = function EmptyShowcaseInvite(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    return (
      <div className="showcase-empty-box">
        <p className="showcase-empty-title">This showcase is empty.</p>
        <p className="showcase-empty-text muted">
          Start with a category, then add notes, groupings, and placeholders
          inside it.
        </p>
        <ShowcaseCategoryTile centered onOpen={properties.onOpenAddCategory} />
      </div>
    );
  },
  FilterEmptyState = function FilterEmptyState(
    properties: FilterEmptyStateProperties,
  ): JSX.Element {
    return (
      <div className="showcase-empty-box showcase-empty-box--quiet">
        <p className="showcase-empty-title">
          {properties.activeFilter.emptyTitle}
        </p>
        <p className="showcase-empty-text muted">
          {properties.activeFilter.emptyText}
        </p>
        <div className="showcase-empty-actions">
          <ShowAllCardsButton onShowAllCards={properties.onShowAllCards} />
        </div>
      </div>
    );
  },
  createCategoryMoveHandler = function createCategoryMoveHandler(
    onMoveCategory: ShowcaseCanvasProperties["onMoveCategory"],
    direction: number,
  ): (node: DomainTypes.ShowcaseNode) => void {
    return function handleCategoryMove(node): void {
      onMoveCategory(node, direction);
    };
  },
  buildCategorySectionProperties = function buildCategorySectionProperties(
    properties: ShowcaseCanvasProperties,
    node: DomainTypes.ShowcaseNode,
    rootIndex: number,
  ): CategorySectionProperties {
    return {
      ...properties.gridProps,
      canMoveDown: rootIndex !== -1 && rootIndex < properties.nodes.length - 1,
      canMoveUp: rootIndex > 0,
      category: node,
      onMoveDown: createCategoryMoveHandler(properties.onMoveCategory, 1),
      onMoveUp: createCategoryMoveHandler(properties.onMoveCategory, -1),
      onRemove: properties.gridProps.onRemove,
      onRename: properties.onRename,
    };
  },
  renderRootCategorySection = function renderRootCategorySection(
    properties: ShowcaseCanvasProperties,
    node: DomainTypes.ShowcaseNode,
  ): JSX.Element | undefined {
    if (node.node_type !== "category") {
      return undefined;
    }
    const rootIndex = properties.nodes.findIndex(
      (entry) => entry.id === node.id,
    );
    return (
      <ShowcaseCategorySection
        key={node.id}
        {...buildCategorySectionProperties(properties, node, rootIndex)}
      />
    );
  },
  ExpandedCategoryList = function ExpandedCategoryList(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    return (
      <>
        {properties.filteredDisplayChildren.map((node) =>
          renderRootCategorySection(properties, node),
        )}
        <ShowcaseCategoryTile onOpen={properties.onOpenAddCategory} />
      </>
    );
  },
  buildFilterEmptyProperties = function buildFilterEmptyProperties(
    properties: ShowcaseCanvasProperties,
  ): FilterEmptyStateProperties {
    return {
      activeFilter: properties.activeFilter,
      onShowAllCards: properties.onShowAllCards,
    };
  },
  resolveCanvasContent = function resolveCanvasContent(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    if (properties.filterEmpty) {
      return <FilterEmptyState {...buildFilterEmptyProperties(properties)} />;
    }
    if (properties.isRootExpanded) {
      return <ExpandedCategoryList {...properties} />;
    }
    return (
      <ShowcaseItemsGrid
        items={properties.filteredDisplayChildren}
        parent={properties.displayNode}
        {...properties.gridProps}
      />
    );
  },
  // The canvas below the rail: the empty invitations, the drill breadcrumb, and
  // The level's cards. A Category level expands inline; a Grouping level drills.
  ShowcaseCanvasRender = function ShowcaseCanvasRender(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    if (properties.showEmpty) {
      return <EmptyShowcaseInvite {...properties} />;
    }
    return (
      <>
        {properties.displayNode && (
          <ShowcaseBreadcrumb
            onNavigate={properties.onNavigate}
            path={properties.displayPath}
            showcaseName={properties.showcaseName}
          />
        )}
        {resolveCanvasContent(properties)}
      </>
    );
  },
  ShowcaseCanvas = memo(ShowcaseCanvasRender);

export default ShowcaseCanvas;
