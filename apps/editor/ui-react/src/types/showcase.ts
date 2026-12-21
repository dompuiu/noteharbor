import type DomainTypes from "./domain";

// The callbacks and display options every showcase card grid shares. A Category
// Section passes them through to its inline grid, so both levels keep one
// Contract.
export default interface ShowcaseGridActionProperties {
  catalogLayout?: string;
  photoSize: string;
  reorderEnabled?: boolean;
  onReorder: (parentId: number | undefined, orderedIds: number[]) => void;
  onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | void;
  onMoveOut?: (node: DomainTypes.ShowcaseNode) => void;
  onMoveInto?: (node: DomainTypes.ShowcaseNode) => void;
  onDragState?: (state: unknown) => void;
  onDuplicate?: (node: DomainTypes.ShowcaseNode) => void;
  canDuplicate?: boolean;
  onAdd: (parent: DomainTypes.ShowcaseNode | undefined) => void;
  onAddNoteAfter: (
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ) => void;
  onAddGroupingAfter: (
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ) => void;
  onAddShellAfter: (
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ) => void;
  onEditShell: (node: DomainTypes.ShowcaseNode) => void;
  onEditNote?: (note: DomainTypes.Note, nodeId: number) => void;
  onReplaceNote?: (node: DomainTypes.ShowcaseNode) => void;
  onOpenGrouping: (node: DomainTypes.ShowcaseNode) => void;
  onOpenNote: (node: DomainTypes.ShowcaseNode, side: "front" | "back") => void;
  onOpenSiblings?: (node: DomainTypes.ShowcaseNode) => void;
  onOpenShell: (node: DomainTypes.ShowcaseNode) => void;
  onOwnershipToggle?: (
    note: DomainTypes.Note | undefined,
    isOwned: boolean,
    nodeId: number,
  ) => void;
  onPresent?: (node: DomainTypes.ShowcaseNode) => void;
  onRemove: (node: DomainTypes.ShowcaseNode) => void;
  onSetCover: (node: DomainTypes.ShowcaseNode) => void;
  onClearCover: (node: DomainTypes.ShowcaseNode) => void;
}
