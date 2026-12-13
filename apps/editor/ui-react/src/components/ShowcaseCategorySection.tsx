import { ShowcaseItemMenu } from "./ShowcaseItemMenu";
import { ShowcaseItemsGrid } from "./ShowcaseItemsGrid";
import type { Note, ShowcaseNode } from "../types/domain";

// One top-level Category rendered always expanded: a section header plus the
// inline grid of its direct children. Groupings inside still drill (they nest);
// only the Category level is expanded, so a Category never needs an `onOpen`.
export interface ShowcaseCategorySectionProps {
  category: ShowcaseNode;
  catalogLayout?: string;
  photoSize: string;
  reorderEnabled?: boolean;
  onReorder: (parentId: number | null, orderedIds: number[]) => void;
  onMove: (
    sourceId: number,
    parentId: number | null,
    position: number,
  ) => Promise<boolean> | void;
  onMoveOut?: (node: ShowcaseNode) => void;
  onMoveInto?: (node: ShowcaseNode) => void;
  onDragState?: (state: unknown) => void;
  onAdd: (parent: ShowcaseNode | null) => void;
  onAddNoteAfter: (parent: ShowcaseNode | null, node: ShowcaseNode) => void;
  onAddGroupingAfter: (parent: ShowcaseNode | null, node: ShowcaseNode) => void;
  onAddShellAfter: (parent: ShowcaseNode | null, node: ShowcaseNode) => void;
  onEditShell: (node: ShowcaseNode) => void;
  onEditNote?: (note: Note, nodeId: number) => void;
  onReplaceNote?: (node: ShowcaseNode) => void;
  onOpenGrouping: (node: ShowcaseNode) => void;
  onOpenNote: (node: ShowcaseNode, side: "front" | "back") => void;
  onOpenSiblings?: (node: ShowcaseNode) => void;
  onOpenShell: (node: ShowcaseNode) => void;
  onOwnershipToggle?: (
    note: Note | null,
    owned: boolean,
    nodeId: number,
  ) => void;
  onPresent?: (node: ShowcaseNode) => void;
  onRemove: (node: ShowcaseNode) => void;
  onRename: (node: ShowcaseNode) => void;
  onDuplicate?: (node: ShowcaseNode) => void;
  canDuplicate?: boolean;
  onMoveUp?: (node: ShowcaseNode) => void;
  onMoveDown?: (node: ShowcaseNode) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onSetCover: (node: ShowcaseNode) => void;
  onClearCover: (node: ShowcaseNode) => void;
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function categoryMeta(children: ShowcaseNode[]) {
  const groupings = children.filter(
    (node) => node.node_type === "grouping",
  ).length;
  const entries = children.length - groupings;
  return [
    entries > 0 ? countLabel(entries, "entry", "entries") : "",
    groupings > 0 ? countLabel(groupings, "grouping", "groupings") : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function ShowcaseCategorySection({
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
  const children = category.children ?? [];
  const meta = categoryMeta(children);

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
}

export { ShowcaseCategorySection };
