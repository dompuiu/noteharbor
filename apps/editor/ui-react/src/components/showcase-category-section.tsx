"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseGridActionProperties from "../types/showcase";
import ShowcaseItemMenu from "./showcase-item-menu";
import ShowcaseItemsGrid from "./showcase-items-grid";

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

type CategoryMenuProperties = ComponentProps<typeof ShowcaseItemMenu>;
type CategoryGridProperties = ComponentProps<typeof ShowcaseItemsGrid>;

type CategoryGridContentProperties = Pick<
  CategoryGridProperties,
  | "canDuplicate"
  | "catalogLayout"
  | "items"
  | "onRenameGrouping"
  | "parent"
  | "photoSize"
  | "reorderEnabled"
>;
type CategoryGridReorderProperties = Pick<
  CategoryGridProperties,
  "onDragState" | "onMove" | "onMoveInto" | "onMoveOut" | "onReorder"
>;
type CategoryGridAddProperties = Pick<
  CategoryGridProperties,
  | "onAdd"
  | "onAddGroupingAfter"
  | "onAddNoteAfter"
  | "onAddShellAfter"
  | "onClearCover"
  | "onEditNote"
  | "onEditShell"
  | "onOwnershipToggle"
  | "onReplaceNote"
  | "onSetCover"
>;
type CategoryGridOpenProperties = Pick<
  CategoryGridProperties,
  | "onDuplicate"
  | "onOpenGrouping"
  | "onOpenNote"
  | "onOpenShell"
  | "onOpenSiblings"
  | "onPresent"
  | "onRemove"
>;

const countLabel = function countLabel(
    count: number,
    singular: string,
    plural: string,
  ): string {
    let text = plural;
    if (count === 1) {
      text = singular;
    }
    return `${count} ${text}`;
  },
  categoryMeta = function categoryMeta(
    children: readonly DomainTypes.ShowcaseNode[],
  ): string {
    const groupings = children.filter(
        (node) => node.node_type === "grouping",
      ).length,
      entries = children.length - groupings;
    let value = "",
      value2 = "";
    if (entries > 0) {
      value = countLabel(entries, "entry", "entries");
    }
    if (groupings > 0) {
      value2 = countLabel(groupings, "grouping", "groupings");
    }
    return [value, value2].filter(Boolean).join(" · ");
  },
  createCategoryCallback = function createCategoryCallback(
    handler: ((node: DomainTypes.ShowcaseNode) => void) | undefined,
    category: DomainTypes.ShowcaseNode,
  ): () => void {
    return function handleCategoryCallback(): void {
      handler?.(category);
    };
  },
  buildCategoryMenuProperties = function buildCategoryMenuProperties(
    properties: ShowcaseCategorySectionProperties,
  ): CategoryMenuProperties {
    const { category } = properties;
    return {
      canDuplicate: properties.canDuplicate ?? false,
      canMoveDown: properties.canMoveDown ?? false,
      canMoveUp: properties.canMoveUp ?? false,
      isCategory: true,
      label: category.name ?? "Category",
      onDuplicate: createCategoryCallback(properties.onDuplicate, category),
      onMoveDown: createCategoryCallback(properties.onMoveDown, category),
      onMoveUp: createCategoryCallback(properties.onMoveUp, category),
      onRemove: createCategoryCallback(properties.onRemove, category),
      onRename: createCategoryCallback(properties.onRename, category),
    };
  },
  CategoryHeader = function CategoryHeader(
    properties: CategoryHeaderProperties,
  ): JSX.Element {
    const { category } = properties.properties;
    return (
      <div className="showcase-category-head">
        <h2 className="showcase-category-title">{category.name}</h2>
        {Boolean(properties.meta) && (
          <p className="showcase-category-meta">{properties.meta}</p>
        )}
        <span aria-hidden="true" className="showcase-category-rule" />
        <ShowcaseItemMenu
          {...buildCategoryMenuProperties(properties.properties)}
        />
      </div>
    );
  },
  buildCategoryGridContentProperties =
    function buildCategoryGridContentProperties(
      properties: ShowcaseCategorySectionProperties,
    ): CategoryGridContentProperties {
      return {
        canDuplicate: properties.canDuplicate ?? false,
        catalogLayout: properties.catalogLayout ?? "labels",
        items: properties.category.children,
        onRenameGrouping: properties.onRename,
        parent: properties.category,
        photoSize: properties.photoSize,
        reorderEnabled: properties.reorderEnabled ?? true,
      };
    },
  buildCategoryGridReorderProperties =
    function buildCategoryGridReorderProperties(
      properties: ShowcaseCategorySectionProperties,
    ): CategoryGridReorderProperties {
      return {
        onDragState: properties.onDragState,
        onMove: properties.onMove,
        onMoveInto: properties.onMoveInto,
        onMoveOut: properties.onMoveOut,
        onReorder: properties.onReorder,
      };
    },
  buildCategoryGridAddProperties = function buildCategoryGridAddProperties(
    properties: ShowcaseCategorySectionProperties,
  ): CategoryGridAddProperties {
    return {
      onAdd: properties.onAdd,
      onAddGroupingAfter: properties.onAddGroupingAfter,
      onAddNoteAfter: properties.onAddNoteAfter,
      onAddShellAfter: properties.onAddShellAfter,
      onClearCover: properties.onClearCover,
      onEditNote: properties.onEditNote,
      onEditShell: properties.onEditShell,
      onOwnershipToggle: properties.onOwnershipToggle,
      onReplaceNote: properties.onReplaceNote,
      onSetCover: properties.onSetCover,
    };
  },
  buildCategoryGridOpenProperties = function buildCategoryGridOpenProperties(
    properties: ShowcaseCategorySectionProperties,
  ): CategoryGridOpenProperties {
    return {
      onDuplicate: properties.onDuplicate,
      onOpenGrouping: properties.onOpenGrouping,
      onOpenNote: properties.onOpenNote,
      onOpenShell: properties.onOpenShell,
      onOpenSiblings: properties.onOpenSiblings,
      onPresent: properties.onPresent,
      onRemove: properties.onRemove,
    };
  },
  buildCategoryGridProperties = function buildCategoryGridProperties(
    properties: ShowcaseCategorySectionProperties,
  ): CategoryGridProperties {
    const content = buildCategoryGridContentProperties(properties),
      reorder = buildCategoryGridReorderProperties(properties),
      add = buildCategoryGridAddProperties(properties),
      open = buildCategoryGridOpenProperties(properties);
    return { ...content, ...reorder, ...add, ...open };
  },
  ShowcaseCategorySection = function ShowcaseCategorySection(
    properties: ShowcaseCategorySectionProperties,
  ): JSX.Element {
    const meta = categoryMeta(properties.category.children);
    return (
      <section
        aria-label={`Category ${properties.category.name}`}
        className="showcase-category-section"
      >
        <CategoryHeader meta={meta} properties={properties} />
        <ShowcaseItemsGrid {...buildCategoryGridProperties(properties)} />
      </section>
    );
  };

export default ShowcaseCategorySection;
