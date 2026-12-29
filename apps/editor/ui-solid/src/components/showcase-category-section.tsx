/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Category section composes its header menu and inline child grid from the shared grid action contract. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import type ShowcaseGridActionProperties from "../types/showcase";
import ShowcaseItemMenu from "./showcase-item-menu";
import ShowcaseItemsGrid from "./showcase-items-grid";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";

// One top-level Category rendered always expanded: a section header plus the
// Inline grid of its direct children. Groupings inside still drill (they nest);
// Only the Category level is expanded, so a Category never needs an `onOpen`.
interface ShowcaseCategorySectionProperties extends ShowcaseGridActionProperties {
  readonly category: DomainTypes.ShowcaseNode;
  readonly onRename: (node: DomainTypes.ShowcaseNode) => void;
  readonly onMoveUp?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onMoveDown?: (node: DomainTypes.ShowcaseNode) => void;
  readonly canMoveUp?: boolean;
  readonly canMoveDown?: boolean;
}

interface CategoryHeaderProperties {
  readonly meta: string;
  readonly properties: ShowcaseCategorySectionProperties;
}

const { pluralWord: pluralWordSolid } = showcaseCatalogCardHelpers,
  countLabelSolid = function countLabelSolid(
    countSolid: number,
    singularSolid: string,
    pluralSolid: string,
  ): string {
    return `${countSolid} ${pluralWordSolid(countSolid, singularSolid, pluralSolid)}`;
  },
  categoryMetaSolid = function categoryMetaSolid(
    childrenSolid: readonly DomainTypes.ShowcaseNode[],
  ): string {
    const groupingsSolid = childrenSolid.filter(
        (nodeSolid) => nodeSolid.node_type === "grouping",
      ).length,
      entriesSolid = childrenSolid.length - groupingsSolid;
    let valueSolid = "",
      value2Solid = "";
    if (entriesSolid > 0) {
      valueSolid = countLabelSolid(entriesSolid, "entry", "entries");
    }
    if (groupingsSolid > 0) {
      value2Solid = countLabelSolid(groupingsSolid, "grouping", "groupings");
    }
    return [valueSolid, value2Solid].filter(Boolean).join(" · ");
  },
  callCategoryHandlerSolid = function callCategoryHandlerSolid(
    handlerSolid: ((nodeSolid: DomainTypes.ShowcaseNode) => void) | undefined,
    categorySolid: DomainTypes.ShowcaseNode,
  ): void {
    handlerSolid?.(categorySolid);
  },
  CategoryHeader = function CategoryHeader(
    properties: CategoryHeaderProperties,
  ): JSX.Element {
    const sectionSolid = (): ShowcaseCategorySectionProperties =>
      properties.properties;
    return (
      <div class="showcase-category-head">
        <h2 class="showcase-category-title">{sectionSolid().category.name}</h2>
        <Show when={Boolean(properties.meta)}>
          <p class="showcase-category-meta">{properties.meta}</p>
        </Show>
        <span aria-hidden="true" class="showcase-category-rule" />
        <ShowcaseItemMenu
          canDuplicate={sectionSolid().canDuplicate ?? false}
          canMoveDown={sectionSolid().canMoveDown ?? false}
          canMoveUp={sectionSolid().canMoveUp ?? false}
          isCategory
          label={sectionSolid().category.name ?? "Category"}
          onDuplicate={(): void => {
            callCategoryHandlerSolid(
              sectionSolid().onDuplicate,
              sectionSolid().category,
            );
          }}
          onMoveDown={(): void => {
            callCategoryHandlerSolid(
              sectionSolid().onMoveDown,
              sectionSolid().category,
            );
          }}
          onMoveUp={(): void => {
            callCategoryHandlerSolid(
              sectionSolid().onMoveUp,
              sectionSolid().category,
            );
          }}
          onRemove={(): void => {
            callCategoryHandlerSolid(
              sectionSolid().onRemove,
              sectionSolid().category,
            );
          }}
          onRename={(): void => {
            callCategoryHandlerSolid(
              sectionSolid().onRename,
              sectionSolid().category,
            );
          }}
        />
      </div>
    );
  },
  ShowcaseCategorySection = function ShowcaseCategorySection(
    properties: ShowcaseCategorySectionProperties,
  ): JSX.Element {
    const metaSolid = (): string =>
      categoryMetaSolid(properties.category.children);
    return (
      <section
        aria-label={`Category ${properties.category.name}`}
        class="showcase-category-section"
      >
        <CategoryHeader meta={metaSolid()} properties={properties} />
        <ShowcaseItemsGrid
          canDuplicate={properties.canDuplicate ?? false}
          catalogLayout={properties.catalogLayout ?? "labels"}
          items={properties.category.children}
          onAdd={properties.onAdd}
          onAddGroupingAfter={properties.onAddGroupingAfter}
          onAddNoteAfter={properties.onAddNoteAfter}
          onAddShellAfter={properties.onAddShellAfter}
          onClearCover={properties.onClearCover}
          onDragState={properties.onDragState}
          onDuplicate={properties.onDuplicate}
          onEditNote={properties.onEditNote}
          onEditShell={properties.onEditShell}
          onMove={properties.onMove}
          onMoveInto={properties.onMoveInto}
          onMoveOut={properties.onMoveOut}
          onOpenGrouping={properties.onOpenGrouping}
          onOpenNote={properties.onOpenNote}
          onOpenShell={properties.onOpenShell}
          onOpenSiblings={properties.onOpenSiblings}
          onOwnershipToggle={properties.onOwnershipToggle}
          onPresent={properties.onPresent}
          onRemove={properties.onRemove}
          onRenameGrouping={properties.onRename}
          onReorder={properties.onReorder}
          onReplaceNote={properties.onReplaceNote}
          onSetCover={properties.onSetCover}
          parent={properties.category}
          photoSize={properties.photoSize}
          reorderEnabled={properties.reorderEnabled ?? true}
        />
      </section>
    );
  };

export default ShowcaseCategorySection;
