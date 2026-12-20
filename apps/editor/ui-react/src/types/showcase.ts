import type { Note, ShowcaseNode } from "./domain";

// The callbacks and display options every showcase card grid shares. A Category
// Section passes them through to its inline grid, so both levels keep one
// Contract.
export default interface ShowcaseGridActionProps {
  catalogLayout?: string;
  photoSize: string;
  reorderEnabled?: boolean;
  onReorder: (parentId: number | undefined, orderedIds: number[]) => void;
  onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | void;
  onMoveOut?: (node: ShowcaseNode) => void;
  onMoveInto?: (node: ShowcaseNode) => void;
  onDragState?: (state: unknown) => void;
  onDuplicate?: (node: ShowcaseNode) => void;
  canDuplicate?: boolean;
  onAdd: (parent: ShowcaseNode | undefined) => void;
  onAddNoteAfter: (
    parent: ShowcaseNode | undefined,
    node: ShowcaseNode,
  ) => void;
  onAddGroupingAfter: (
    parent: ShowcaseNode | undefined,
    node: ShowcaseNode,
  ) => void;
  onAddShellAfter: (
    parent: ShowcaseNode | undefined,
    node: ShowcaseNode,
  ) => void;
  onEditShell: (node: ShowcaseNode) => void;
  onEditNote?: (note: Note, nodeId: number) => void;
  onReplaceNote?: (node: ShowcaseNode) => void;
  onOpenGrouping: (node: ShowcaseNode) => void;
  onOpenNote: (node: ShowcaseNode, side: "front" | "back") => void;
  onOpenSiblings?: (node: ShowcaseNode) => void;
  onOpenShell: (node: ShowcaseNode) => void;
  onOwnershipToggle?: (
    note: Note | undefined,
    owned: boolean,
    nodeId: number,
  ) => void;
  onPresent?: (node: ShowcaseNode) => void;
  onRemove: (node: ShowcaseNode) => void;
  onSetCover: (node: ShowcaseNode) => void;
  onClearCover: (node: ShowcaseNode) => void;
}
