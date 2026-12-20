import { ShowcaseItemMenu } from "./ShowcaseItemMenu";
import { ShowcaseItemsGrid } from "./ShowcaseItemsGrid";
import type { ShowcaseNode } from "../types/domain";
import type { ShowcaseGridActionProps } from "../types/showcase";

// One top-level Category rendered always expanded: a section header plus the
// Inline grid of its direct children. Groupings inside still drill (they nest);
// Only the Category level is expanded, so a Category never needs an `onOpen`.
interface ShowcaseCategorySectionProps extends ShowcaseGridActionProps {
  category: ShowcaseNode;
  onRename: (node: ShowcaseNode) => void;
  onMoveUp?: (node: ShowcaseNode) => void;
  onMoveDown?: (node: ShowcaseNode) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

const countLabel = function countLabel(
    count: number,
    singular: string,
    plural: string,
  ) {
    return `${count} ${count === 1 ? singular : plural}`;
  },
  categoryMeta = function categoryMeta(children: ShowcaseNode[]) {
    const groupings = children.filter(
        (node) => node.node_type === "grouping",
      ).length,
      entries = children.length - groupings;
    return [
      entries > 0 ? countLabel(entries, "entry", "entries") : "",
      groupings > 0 ? countLabel(groupings, "grouping", "groupings") : "",
    ]
      .filter(Boolean)
      .join(" · ");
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
  }: ShowcaseCategorySectionProps) {
    const { children } = category,
      meta = categoryMeta(children);

    return (
      <section
        aria-label={`Category ${category.name}`}
        className="showcase-category-section"
      >
        <div className="showcase-category-head">
          <h2 className="showcase-category-title">{category.name}</h2>
          {meta ? <p className="showcase-category-meta">{meta}</p> : null}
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

export { ShowcaseCategorySection };
