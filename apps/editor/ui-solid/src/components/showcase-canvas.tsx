/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Showcase canvas composes the breadcrumb, category sections, empty invitations, and grid for one level. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For, Match, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { CardFilterOption } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import ShowcaseBreadcrumb from "./showcase-breadcrumb";
import ShowcaseCategorySection from "./showcase-category-section";
import ShowcaseCategoryTile from "./showcase-category-tile";
import ShowcaseItemsGrid from "./showcase-items-grid";

type ShowcaseItemsGridProperties =
  /* jscpd:ignore-start */
  ShowcaseItemsGridTypes["ShowcaseItemsGridProperties"];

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
/* jscpd:ignore-end */

interface RootCategorySectionProperties {
  readonly node: DomainTypes.ShowcaseNode;
  readonly properties: ShowcaseCanvasProperties;
}

const ShowAllCardsButtonSolid = function ShowAllCardsButtonSolid(
    properties: ShowAllCardsButtonProperties,
  ): JSX.Element {
    return (
      <button
        class="button"
        onClick={(): void => {
          properties.onShowAllCards();
        }}
        type="button"
      >
        Show all cards
      </button>
    );
  },
  EmptyShowcaseInviteSolid = function EmptyShowcaseInviteSolid(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    return (
      <div class="showcase-empty-box">
        <p class="showcase-empty-title">This showcase is empty.</p>
        <p class="showcase-empty-text muted">
          Start with a category, then add notes, groupings, and placeholders
          inside it.
        </p>
        <ShowcaseCategoryTile centered onOpen={properties.onOpenAddCategory} />
      </div>
    );
  },
  FilterEmptyStateSolid = function FilterEmptyStateSolid(
    properties: FilterEmptyStateProperties,
  ): JSX.Element {
    return (
      <div class="showcase-empty-box showcase-empty-box--quiet">
        <p class="showcase-empty-title">{properties.activeFilter.emptyTitle}</p>
        <p class="showcase-empty-text muted">
          {properties.activeFilter.emptyText}
        </p>
        <div class="showcase-empty-actions">
          <ShowAllCardsButtonSolid onShowAllCards={properties.onShowAllCards} />
        </div>
      </div>
    );
  },
  RootCategorySectionSolid = function RootCategorySectionSolid(
    properties: RootCategorySectionProperties,
  ): JSX.Element {
    const rootIndexSolid = (): number => {
        return properties.properties.nodes.findIndex(
          (entry) => entry.id === properties.node.id,
        );
      },
      gridPropertiesSolid = (): ShowcaseCanvasProperties["gridProps"] =>
        properties.properties.gridProps;
    return (
      <ShowcaseCategorySection
        canDuplicate={gridPropertiesSolid().canDuplicate ?? false}
        canMoveDown={
          rootIndexSolid() !== -1 &&
          rootIndexSolid() < properties.properties.nodes.length - 1
        }
        canMoveUp={rootIndexSolid() > 0}
        catalogLayout={gridPropertiesSolid().catalogLayout}
        category={properties.node}
        onAdd={gridPropertiesSolid().onAdd}
        onAddGroupingAfter={gridPropertiesSolid().onAddGroupingAfter}
        onAddNoteAfter={gridPropertiesSolid().onAddNoteAfter}
        onAddShellAfter={gridPropertiesSolid().onAddShellAfter}
        onClearCover={gridPropertiesSolid().onClearCover}
        onDragState={gridPropertiesSolid().onDragState}
        onDuplicate={gridPropertiesSolid().onDuplicate}
        onEditNote={gridPropertiesSolid().onEditNote}
        onEditShell={gridPropertiesSolid().onEditShell}
        onMove={gridPropertiesSolid().onMove}
        onMoveDown={(node): void => {
          properties.properties.onMoveCategory(node, 1);
        }}
        onMoveInto={gridPropertiesSolid().onMoveInto}
        onMoveOut={gridPropertiesSolid().onMoveOut}
        onMoveUp={(node): void => {
          properties.properties.onMoveCategory(node, -1);
        }}
        onOpenGrouping={gridPropertiesSolid().onOpenGrouping}
        onOpenNote={gridPropertiesSolid().onOpenNote}
        onOpenShell={gridPropertiesSolid().onOpenShell}
        onOpenSiblings={gridPropertiesSolid().onOpenSiblings}
        onOwnershipToggle={gridPropertiesSolid().onOwnershipToggle}
        onPresent={gridPropertiesSolid().onPresent}
        onRemove={gridPropertiesSolid().onRemove}
        onRename={properties.properties.onRename}
        onReorder={gridPropertiesSolid().onReorder}
        onReplaceNote={gridPropertiesSolid().onReplaceNote}
        onSetCover={gridPropertiesSolid().onSetCover}
        photoSize={gridPropertiesSolid().photoSize}
        reorderEnabled={gridPropertiesSolid().reorderEnabled}
      />
    );
  },
  ExpandedCategoryListSolid = function ExpandedCategoryListSolid(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    return (
      <>
        <For each={properties.filteredDisplayChildren}>
          {(node) => {
            return (
              <Show when={node.node_type === "category"}>
                <RootCategorySectionSolid node={node} properties={properties} />
              </Show>
            );
          }}
        </For>
        <ShowcaseCategoryTile onOpen={properties.onOpenAddCategory} />
      </>
    );
  },
  CanvasContentSolid = function CanvasContentSolid(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    return (
      <Switch
        fallback={
          <ShowcaseItemsGrid
            items={properties.filteredDisplayChildren}
            parent={properties.displayNode}
            {...properties.gridProps}
          />
        }
      >
        <Match when={properties.filterEmpty}>
          <FilterEmptyStateSolid
            activeFilter={properties.activeFilter}
            onShowAllCards={properties.onShowAllCards}
          />
        </Match>
        <Match when={properties.isRootExpanded}>
          <ExpandedCategoryListSolid {...properties} />
        </Match>
      </Switch>
    );
  },
  // The canvas below the rail: the empty invitations, the drill breadcrumb, and
  // The level's cards. A Category level expands inline; a Grouping level drills.
  ShowcaseCanvas = function ShowcaseCanvas(
    properties: ShowcaseCanvasProperties,
  ): JSX.Element {
    return (
      <Show
        when={!properties.showEmpty}
        fallback={<EmptyShowcaseInviteSolid {...properties} />}
      >
        <Show when={properties.displayNode !== undefined}>
          <ShowcaseBreadcrumb
            onNavigate={properties.onNavigate}
            path={properties.displayPath}
            showcaseName={properties.showcaseName}
          />
        </Show>
        <CanvasContentSolid {...properties} />
      </Show>
    );
  };

export default ShowcaseCanvas;
