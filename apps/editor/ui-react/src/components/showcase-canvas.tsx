import ShowcaseItemsGrid, {
  type ShowcaseItemsGridProps as ShowcaseItemsGridProperties,
} from "./showcase-items-grid";
import type { CardFilterOption } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import ShowcaseBreadcrumb from "./showcase-breadcrumb";
import ShowcaseCategorySection from "./showcase-category-section";
import ShowcaseCategoryTile from "./showcase-category-tile";

interface ShowcaseCanvasProperties {
  activeFilter: CardFilterOption;
  displayNode: DomainTypes.ShowcaseNode | undefined;
  displayPath: DomainTypes.ShowcaseNode[];
  filterEmpty: boolean;
  filteredDisplayChildren: DomainTypes.ShowcaseNode[];
  gridProps: Omit<ShowcaseItemsGridProperties, "parent" | "items">;
  isRootExpanded: boolean;
  nodes: DomainTypes.ShowcaseNode[];
  showcaseName: string;
  showEmpty: boolean;
  onNavigate: (targetIndex: number) => void;
  onOpenAddCategory: () => void;
  onShowAllCards: () => void;
  onMoveCategory: (node: DomainTypes.ShowcaseNode, direction: number) => void;
  onRename: (node: DomainTypes.ShowcaseNode) => void;
}

// The canvas below the rail: the empty invitations, the drill breadcrumb, and
// The level's cards. A Category level expands inline; a Grouping level drills.
const ShowcaseCanvas = function ShowcaseCanvas({
  activeFilter,
  displayNode,
  displayPath,
  filterEmpty,
  filteredDisplayChildren,
  gridProps,
  isRootExpanded,
  nodes,
  showcaseName,
  showEmpty,
  onNavigate,
  onOpenAddCategory,
  onShowAllCards,
  onMoveCategory,
  onRename,
}: ShowcaseCanvasProperties) {
  if (showEmpty) {
    return (
      <div className="showcase-empty-box">
        <p className="showcase-empty-title">This showcase is empty.</p>
        <p className="showcase-empty-text muted">
          Start with a category, then add notes, groupings, and placeholders
          inside it.
        </p>
        <ShowcaseCategoryTile centered onOpen={onOpenAddCategory} />
      </div>
    );
  }

  let content;
  if (filterEmpty) {
    content = (
      <div className="showcase-empty-box showcase-empty-box--quiet">
        <p className="showcase-empty-title">{activeFilter.emptyTitle}</p>
        <p className="showcase-empty-text muted">{activeFilter.emptyText}</p>
        <div className="showcase-empty-actions">
          <button className="button" onClick={onShowAllCards} type="button">
            Show all cards
          </button>
        </div>
      </div>
    );
  } else if (isRootExpanded) {
    content = (
      <>
        {filteredDisplayChildren.map((node) => {
          if (node.node_type !== "category") {
            return;
          }

          const rootIndex = nodes.findIndex((entry) => entry.id === node.id);

          return (
            <ShowcaseCategorySection
              canMoveDown={rootIndex !== -1 && rootIndex < nodes.length - 1}
              canMoveUp={rootIndex > 0}
              category={node}
              key={node.id}
              {...gridProps}
              onMoveDown={(target: DomainTypes.ShowcaseNode) =>
                onMoveCategory(target, 1)
              }
              onMoveUp={(target: DomainTypes.ShowcaseNode) =>
                onMoveCategory(target, -1)
              }
              onRemove={gridProps.onRemove}
              onRename={onRename}
            />
          );
        })}
        <ShowcaseCategoryTile onOpen={onOpenAddCategory} />
      </>
    );
  } else {
    content = (
      <ShowcaseItemsGrid
        items={filteredDisplayChildren}
        parent={displayNode}
        {...gridProps}
      />
    );
  }
  return (
    <>
      {displayNode && (
        <ShowcaseBreadcrumb
          showcaseName={showcaseName}
          onNavigate={onNavigate}
          path={displayPath}
        />
      )}

      {content}
    </>
  );
};

export default ShowcaseCanvas;
