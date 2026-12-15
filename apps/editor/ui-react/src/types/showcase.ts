import type { Note, ShowcaseNode } from "./domain";

// The callbacks and display options every showcase card grid shares. A Category
// section passes them through to its inline grid, so both levels keep one
// contract.
export interface ShowcaseGridActionProps {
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
  onDuplicate?: (node: ShowcaseNode) => void;
  canDuplicate?: boolean;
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
  onSetCover: (node: ShowcaseNode) => void;
  onClearCover: (node: ShowcaseNode) => void;
}
