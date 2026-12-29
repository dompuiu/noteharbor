/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- jscpd ignore markers wrap intentional React-parity duplicate blocks. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type DomainTypes from "./domain";

// The callbacks and display options every showcase card grid shares. A Category
// Section passes them through to its inline grid, so both levels keep one
// Contract.
export default interface ShowcaseGridActionProperties {
  readonly catalogLayout?: string;
  readonly photoSize: string;
  readonly reorderEnabled?: boolean;
  readonly onReorder: (
    parentId: number | undefined,
    orderedIds: readonly number[],
  ) => void;
  readonly onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | boolean;
  readonly onMoveOut?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onMoveInto?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onDragState?: (state: unknown) => void;
  readonly onDuplicate?: (node: DomainTypes.ShowcaseNode) => void;
  readonly canDuplicate?: boolean;
  readonly onAdd: (parent: DomainTypes.ShowcaseNode | undefined) => void;
  readonly onAddNoteAfter: (
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ) => void;
  readonly onAddGroupingAfter: (
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ) => void;
  readonly onAddShellAfter: (
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ) => void;
  readonly onEditShell: (node: DomainTypes.ShowcaseNode) => void;
  readonly onEditNote?: (note: DomainTypes.Note, nodeId: number) => void;
  readonly onReplaceNote?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onOpenGrouping: (node: DomainTypes.ShowcaseNode) => void;
  readonly onOpenNote: (
    node: DomainTypes.ShowcaseNode,
    side: "front" | "back",
  ) => void;
  readonly onOpenSiblings?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onOpenShell: (node: DomainTypes.ShowcaseNode) => void;
  readonly onOwnershipToggle?: (
    note: DomainTypes.Note | undefined,
    isOwned: boolean,
    nodeId: number,
  ) => void;
  readonly onPresent?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onRemove: (node: DomainTypes.ShowcaseNode) => void;
  readonly onSetCover: (node: DomainTypes.ShowcaseNode) => void;
  readonly onClearCover: (node: DomainTypes.ShowcaseNode) => void;
}
/* jscpd:ignore-end */
