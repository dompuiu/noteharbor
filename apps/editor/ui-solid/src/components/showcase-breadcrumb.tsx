/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/sort-imports -- Showcase breadcrumb keeps its root, grouping links, and plain category segments together. */
import { For, Match, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";

// The drill navigation above the grid. Every grouping ancestor in the
// Breadcrumb is a real control that jumps to that level; the Showcase segment
// Returns to the top level and the current node is plain text. Category
// Segments are plain text too: categories always render expanded at the root
// And never have their own level, so there is nowhere to jump to
// (presentation spec §6).
interface ShowcaseBreadcrumbProperties {
  readonly onNavigate: (targetIndex: number) => void;
  readonly path: readonly DomainTypes.ShowcaseNode[];
  readonly showcaseName: string;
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

const RootBreadcrumbItemSolid = function RootBreadcrumbItemSolid(
    properties: RootBreadcrumbItemProperties,
  ): JSX.Element {
    return (
      <li class="showcase-breadcrumb-item">
        <button
          class="showcase-breadcrumb-link"
          onClick={(): void => {
            properties.onNavigate(-1);
          }}
          type="button"
        >
          {properties.showcaseName}
        </button>
      </li>
    );
  },
  BreadcrumbSeparatorSolid = function BreadcrumbSeparatorSolid(): JSX.Element {
    return (
      <span aria-hidden="true" class="showcase-breadcrumb-sep">
        ›
      </span>
    );
  },
  CurrentBreadcrumbItemSolid = function CurrentBreadcrumbItemSolid(
    properties: BreadcrumbNodeProperties,
  ): JSX.Element {
    return (
      <li class="showcase-breadcrumb-item">
        <BreadcrumbSeparatorSolid />
        <span aria-current="page" class="showcase-breadcrumb-current">
          {properties.node.name}
        </span>
      </li>
    );
  },
  CategoryBreadcrumbItemSolid = function CategoryBreadcrumbItemSolid(
    properties: BreadcrumbNodeProperties,
  ): JSX.Element {
    return (
      <li class="showcase-breadcrumb-item">
        <BreadcrumbSeparatorSolid />
        <span class="showcase-breadcrumb-text">{properties.node.name}</span>
      </li>
    );
  },
  LinkBreadcrumbItemSolid = function LinkBreadcrumbItemSolid(
    properties: LinkBreadcrumbItemProperties,
  ): JSX.Element {
    return (
      <li class="showcase-breadcrumb-item">
        <BreadcrumbSeparatorSolid />
        <button
          class="showcase-breadcrumb-link"
          onClick={(): void => {
            properties.onNavigate(properties.index);
          }}
          type="button"
        >
          {properties.node.name}
        </button>
      </li>
    );
  },
  ShowcaseBreadcrumb = function ShowcaseBreadcrumb(
    properties: ShowcaseBreadcrumbProperties,
  ): JSX.Element {
    return (
      <nav aria-label="Showcase breadcrumb" class="showcase-breadcrumb">
        <ol class="showcase-breadcrumb-list">
          <RootBreadcrumbItemSolid
            onNavigate={properties.onNavigate}
            showcaseName={properties.showcaseName}
          />
          <For each={properties.path}>
            {(node, index) => {
              return (
                <Switch
                  fallback={
                    <LinkBreadcrumbItemSolid
                      index={index()}
                      node={node}
                      onNavigate={properties.onNavigate}
                    />
                  }
                >
                  <Match when={index() === properties.path.length - 1}>
                    <CurrentBreadcrumbItemSolid node={node} />
                  </Match>
                  <Match when={node.node_type === "category"}>
                    <CategoryBreadcrumbItemSolid node={node} />
                  </Match>
                </Switch>
              );
            }}
          </For>
        </ol>
      </nav>
    );
  };

export default ShowcaseBreadcrumb;
