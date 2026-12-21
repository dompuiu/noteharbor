// The drill navigation above the grid. Every grouping ancestor in the
// Breadcrumb is a real control that jumps to that level; the Showcase segment
// Returns to the top level and the current node is plain text. Category
// Segments are plain text too: categories always render expanded at the root
// And never have their own level, so there is nowhere to jump to
// (presentation spec §6).
//
import type DomainTypes from "../types/domain";

// `onNavigate(targetIndex)` takes the breadcrumb index of the level to open,
// With `-1` meaning the Showcase root.
interface ShowcaseBreadcrumbProperties {
  showcaseName: string;
  path: DomainTypes.ShowcaseNode[];
  onNavigate: (targetIndex: number) => void;
}

const RootBreadcrumbItem = function RootBreadcrumbItem({
    onNavigate,
    showcaseName,
  }: {
    onNavigate: (targetIndex: number) => void;
    showcaseName: string;
  }) {
    return (
      <li className="showcase-breadcrumb-item">
        <button
          className="showcase-breadcrumb-link"
          onClick={() => onNavigate(-1)}
          type="button"
        >
          {showcaseName}
        </button>
      </li>
    );
  },
  BreadcrumbSeparator = function BreadcrumbSeparator() {
    return (
      <span aria-hidden="true" className="showcase-breadcrumb-sep">
        ›
      </span>
    );
  },
  CurrentBreadcrumbItem = function CurrentBreadcrumbItem({
    node,
  }: {
    node: DomainTypes.ShowcaseNode;
  }) {
    return (
      <li className="showcase-breadcrumb-item">
        <BreadcrumbSeparator />
        <span aria-current="page" className="showcase-breadcrumb-current">
          {node.name}
        </span>
      </li>
    );
  },
  CategoryBreadcrumbItem = function CategoryBreadcrumbItem({
    node,
  }: {
    node: DomainTypes.ShowcaseNode;
  }) {
    return (
      <li className="showcase-breadcrumb-item">
        <BreadcrumbSeparator />
        <span className="showcase-breadcrumb-text">{node.name}</span>
      </li>
    );
  },
  LinkBreadcrumbItem = function LinkBreadcrumbItem({
    index,
    node,
    onNavigate,
  }: {
    index: number;
    node: DomainTypes.ShowcaseNode;
    onNavigate: (targetIndex: number) => void;
  }) {
    return (
      <li className="showcase-breadcrumb-item">
        <BreadcrumbSeparator />
        <button
          className="showcase-breadcrumb-link"
          onClick={() => onNavigate(index)}
          type="button"
        >
          {node.name}
        </button>
      </li>
    );
  },
  ShowcaseBreadcrumb = function ShowcaseBreadcrumb({
    showcaseName,
    path,
    onNavigate,
  }: ShowcaseBreadcrumbProperties) {
    return (
      <nav aria-label="Showcase breadcrumb" className="showcase-breadcrumb">
        <ol className="showcase-breadcrumb-list">
          <RootBreadcrumbItem
            onNavigate={onNavigate}
            showcaseName={showcaseName}
          />

          {path.map((node, index) => {
            const isCurrent = index === path.length - 1,
              isCategory = node.node_type === "category";

            // Categories never have their own level, so they are plain text even
            // As ancestors. Grouping ancestors stay links; the current node is
            // The page.
            if (isCurrent) {
              return <CurrentBreadcrumbItem key={node.id} node={node} />;
            }

            if (isCategory) {
              return <CategoryBreadcrumbItem key={node.id} node={node} />;
            }

            return (
              <LinkBreadcrumbItem
                index={index}
                key={node.id}
                node={node}
                onNavigate={onNavigate}
              />
            );
          })}
        </ol>
      </nav>
    );
  };

export default ShowcaseBreadcrumb;
