import type DomainTypes from "../types/domain";
import type ShowcaseGridActionProperties from "../types/showcase";
import ShowcaseItemMenu from "./showcase-item-menu";
import ShowcaseItemsGrid from "./showcase-items-grid";

// One top-level Category rendered always expanded: a section header plus the
// Inline grid of its direct children. Groupings inside still drill (they nest);
// Only the Category level is expanded, so a Category never needs an `onOpen`.
interface ShowcaseCategorySectionProperties extends ShowcaseGridActionProperties {
  category: DomainTypes.ShowcaseNode;
  onRename: (node: DomainTypes.ShowcaseNode) => void;
  onMoveUp?: (node: DomainTypes.ShowcaseNode) => void;
  onMoveDown?: (node: DomainTypes.ShowcaseNode) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

const countLabel = function countLabel(
    count: number,
    singular: string,
    plural: string,
  ) {
    let text;
    if (count === 1) {
      text = singular;
    } else {
      text = plural;
    }
    return `${count} ${text}`;
  },
  categoryMeta = function categoryMeta(children: DomainTypes.ShowcaseNode[]) {
    const groupings = children.filter(
        (node) => node.node_type === "grouping",
      ).length,
      entries = children.length - groupings;
    let value, value2;
    if (entries > 0) {
      value = countLabel(entries, "entry", "entries");
    } else {
      value = "";
    }

    if (groupings > 0) {
      value2 = countLabel(groupings, "grouping", "groupings");
    } else {
      value2 = "";
    }
    return [value, value2].filter(Boolean).join(" · ");
  },
  ShowcaseCategorySection = function ShowcaseCategorySection({
    category,
    catalogLayout = "labels",
    photoSize,
    reorderEnabled = true,
    onReorder,
    onMove,
    onMoveOut,
    onMoveInto,
    onDragState,
    onAdd,
    onAddNoteAfter,
    onAddGroupingAfter,
    onAddShellAfter,
    onEditShell,
    onEditNote,
    onReplaceNote,
    onOpenGrouping,
    onOpenNote,
    onOpenSiblings,
    onOpenShell,
    onOwnershipToggle,
    onPresent,
    onRemove,
    onRename,
    onDuplicate,
    canDuplicate = false,
    onMoveUp,
    onMoveDown,
    canMoveUp = false,
    canMoveDown = false,
    onSetCover,
    onClearCover,
  }: ShowcaseCategorySectionProperties) {
    const { children } = category,
      meta = categoryMeta(children);

    return (
      <section
        aria-label={`Category ${category.name}`}
        className="showcase-category-section"
      >
        <div className="showcase-category-head">
          <h2 className="showcase-category-title">{category.name}</h2>
          {Boolean(meta) && <p className="showcase-category-meta">{meta}</p>}
          <span aria-hidden="true" className="showcase-category-rule" />
          <ShowcaseItemMenu
            canDuplicate={canDuplicate}
            canMoveDown={canMoveDown}
            canMoveUp={canMoveUp}
            isCategory
            label={category.name ?? "Category"}
            onDuplicate={() => onDuplicate?.(category)}
            onMoveDown={() => onMoveDown?.(category)}
            onMoveUp={() => onMoveUp?.(category)}
            onRemove={() => onRemove(category)}
            onRename={() => onRename(category)}
          />
        </div>

        <ShowcaseItemsGrid
          canDuplicate={canDuplicate}
          catalogLayout={catalogLayout}
          items={children}
          onAdd={onAdd}
          onAddGroupingAfter={onAddGroupingAfter}
          onAddNoteAfter={onAddNoteAfter}
          onAddShellAfter={onAddShellAfter}
          onClearCover={onClearCover}
          onEditShell={onEditShell}
          onEditNote={onEditNote}
          onDuplicate={onDuplicate}
          onReplaceNote={onReplaceNote}
          onOpenGrouping={onOpenGrouping}
          onOpenNote={onOpenNote}
          onOpenSiblings={onOpenSiblings}
          onOpenShell={onOpenShell}
          onOwnershipToggle={onOwnershipToggle}
          onPresent={onPresent}
          onRemove={onRemove}
          onRenameGrouping={onRename}
          onReorder={onReorder}
          onMove={onMove}
          onMoveOut={onMoveOut}
          onMoveInto={onMoveInto}
          onDragState={onDragState}
          onSetCover={onSetCover}
          parent={category}
          photoSize={photoSize}
          reorderEnabled={reorderEnabled}
        />
      </section>
    );
  };

export default ShowcaseCategorySection;
