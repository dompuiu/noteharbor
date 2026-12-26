// The drill navigation above the grid. Every grouping ancestor in the
// Breadcrumb is a real control that jumps to that level; the Showcase segment
// Returns to the top level and the current node is plain text. Category
// Segments are plain text too: categories always render expanded at the root
// And never have their own level, so there is nowhere to jump to
// (presentation spec §6).
//
"use no memo";

import type DomainTypes from "../types/domain";
import type { JSX } from "react";

// `onNavigate(targetIndex)` takes the breadcrumb index of the level to open,
// With `-1` meaning the Showcase root.
interface ShowcaseBreadcrumbProperties {
  readonly showcaseName: string;
  readonly path: readonly DomainTypes.ShowcaseNode[];
  readonly onNavigate: (targetIndex: number) => void;
}

interface RootBreadcrumbItemProperties {
  readonly onNavigate: (targetIndex: number) => void;
  readonly showcaseName: string;
}

interface LinkBreadcrumbItemProperties {
  readonly index: number;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onNavigate: (targetIndex: number) => void;
}

interface BreadcrumbNodeProperties {
  readonly node: DomainTypes.ShowcaseNode;
}

const createBreadcrumbNavigateHandler =
    function createBreadcrumbNavigateHandler(
      onNavigate: (targetIndex: number) => void,
      targetIndex: number,
    ): () => void {
      return function handleBreadcrumbNavigate(): void {
        onNavigate(targetIndex);
      };
    },
  RootBreadcrumbItem = function RootBreadcrumbItem(
    properties: RootBreadcrumbItemProperties,
  ): JSX.Element {
    return (
      <li className="showcase-breadcrumb-item">
        <button
          className="showcase-breadcrumb-link"
          onClick={createBreadcrumbNavigateHandler(properties.onNavigate, -1)}
          type="button"
        >
          {properties.showcaseName}
        </button>
      </li>
    );
  },
  BreadcrumbSeparator = function BreadcrumbSeparator(): JSX.Element {
    return (
      <span aria-hidden="true" className="showcase-breadcrumb-sep">
        ›
      </span>
    );
  },
  CurrentBreadcrumbItem = function CurrentBreadcrumbItem(
    properties: BreadcrumbNodeProperties,
  ): JSX.Element {
    return (
      <li className="showcase-breadcrumb-item">
        <BreadcrumbSeparator />
        <span aria-current="page" className="showcase-breadcrumb-current">
          {properties.node.name}
        </span>
      </li>
    );
  },
  CategoryBreadcrumbItem = function CategoryBreadcrumbItem(
    properties: BreadcrumbNodeProperties,
  ): JSX.Element {
    return (
      <li className="showcase-breadcrumb-item">
        <BreadcrumbSeparator />
        <span className="showcase-breadcrumb-text">{properties.node.name}</span>
      </li>
    );
  },
  LinkBreadcrumbItem = function LinkBreadcrumbItem(
    properties: LinkBreadcrumbItemProperties,
  ): JSX.Element {
    return (
      <li className="showcase-breadcrumb-item">
        <BreadcrumbSeparator />
        <button
          className="showcase-breadcrumb-link"
          onClick={createBreadcrumbNavigateHandler(
            properties.onNavigate,
            properties.index,
          )}
          type="button"
        >
          {properties.node.name}
        </button>
      </li>
    );
  },
  // Categories never have their own level, so they are plain text even
  // As ancestors. Grouping ancestors stay links; the current node is
  // The page.
  renderBreadcrumbItem = function renderBreadcrumbItem(
    properties: ShowcaseBreadcrumbProperties,
    node: DomainTypes.ShowcaseNode,
    index: number,
  ): JSX.Element {
    if (index === properties.path.length - 1) {
      return <CurrentBreadcrumbItem key={node.id} node={node} />;
    }
    if (node.node_type === "category") {
      return <CategoryBreadcrumbItem key={node.id} node={node} />;
    }
    return (
      <LinkBreadcrumbItem
        index={index}
        key={node.id}
        node={node}
        onNavigate={properties.onNavigate}
      />
    );
  },
  ShowcaseBreadcrumb = function ShowcaseBreadcrumb(
    properties: ShowcaseBreadcrumbProperties,
  ): JSX.Element {
    return (
      <nav aria-label="Showcase breadcrumb" className="showcase-breadcrumb">
        <ol className="showcase-breadcrumb-list">
          <RootBreadcrumbItem
            onNavigate={properties.onNavigate}
            showcaseName={properties.showcaseName}
          />
          {properties.path.map((node, index) =>
            renderBreadcrumbItem(properties, node, index),
          )}
        </ol>
      </nav>
    );
  };

export default ShowcaseBreadcrumb;
