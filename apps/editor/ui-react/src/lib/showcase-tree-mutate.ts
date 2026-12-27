import type DomainTypes from "../types/domain";
import showcaseTreeIndexModule from "./showcase-tree-index";

type NodeUpdate = (node: DomainTypes.ShowcaseNode) => DomainTypes.ShowcaseNode;

interface InsertNodeTreeOptions {
  readonly index: number;
  readonly node: DomainTypes.ShowcaseNode;
  readonly parentId: number | undefined;
}

interface MoveNodeTreeOptions {
  readonly index: number;
  readonly nodeId: number;
  readonly parentId: number | undefined;
}

const {
    buildShowcaseTreeIndex,
    findNodeByIdFromIndex,
    findNodeIdPathFromIndex,
  } = showcaseTreeIndexModule,
  isNodeListChanged = function isNodeListChanged(
    previous: readonly DomainTypes.ShowcaseNode[],
    next: readonly DomainTypes.ShowcaseNode[],
  ): boolean {
    return (
      next.length !== previous.length ||
      next.some((node, index) => node !== previous[index])
    );
  },
  applyNoteOwnedFlag = function applyNoteOwnedFlag(
    node: DomainTypes.ShowcaseNode,
    noteId: number,
    isOwned: boolean,
  ): DomainTypes.ShowcaseNode {
    if (
      node.node_type === "note" &&
      node.note?.id === noteId &&
      node.note.owned !== isOwned
    ) {
      return { ...node, note: { ...node.note, owned: isOwned } };
    }
    return node;
  },
  treeOps = {
    removeChildren: function removeChildren(
      node: DomainTypes.ShowcaseNode,
      nodeId: number,
    ): DomainTypes.ShowcaseNode {
      if (node.children.length === 0) {
        return node;
      }
      const children = treeOps.removeTree(node.children, nodeId);
      if (children === node.children) {
        return node;
      }
      return { ...node, children };
    },
    removeTree: function removeTree(
      nodes: readonly DomainTypes.ShowcaseNode[],
      nodeId: number,
    ): readonly DomainTypes.ShowcaseNode[] {
      const next = nodes
        .filter((node) => node.id !== nodeId)
        .map((node) => treeOps.removeChildren(node, nodeId));
      if (isNodeListChanged(nodes, next)) {
        return next;
      }
      return nodes;
    },
    setOwnedNode: function setOwnedNode(
      node: DomainTypes.ShowcaseNode,
      noteId: number,
      isOwned: boolean,
    ): DomainTypes.ShowcaseNode {
      const ownedNode = applyNoteOwnedFlag(node, noteId, isOwned);
      if (node.children.length === 0) {
        return ownedNode;
      }
      {
        const children = treeOps.setOwnedTree(node.children, noteId, isOwned);
        if (children === node.children) {
          return ownedNode;
        }
        return { ...ownedNode, children };
      }
    },
    setOwnedTree: function setOwnedTree(
      nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
      noteId: number,
      isOwned: boolean,
    ): readonly DomainTypes.ShowcaseNode[] {
      const list = nodes ?? [],
        next = list.map((node) => treeOps.setOwnedNode(node, noteId, isOwned));
      if (isNodeListChanged(list, next)) {
        return next;
      }
      return list;
    },
    updateChildren: function updateChildren(
      node: DomainTypes.ShowcaseNode,
      nodeId: number,
      update: NodeUpdate,
    ): DomainTypes.ShowcaseNode | undefined {
      if (node.id === nodeId) {
        return update(node);
      }
      if (node.children.length === 0) {
        return undefined;
      }
      const children = treeOps.updateTree(node.children, nodeId, update);
      if (children === node.children) {
        return undefined;
      }
      return { ...node, children };
    },
    updateTree: function updateTree(
      nodes: readonly DomainTypes.ShowcaseNode[],
      nodeId: number,
      update: NodeUpdate,
    ): readonly DomainTypes.ShowcaseNode[] {
      const next = nodes.map(
        (node) => treeOps.updateChildren(node, nodeId, update) ?? node,
      );
      if (isNodeListChanged(nodes, next)) {
        return next;
      }
      return nodes;
    },
  },
  // Replace one node anywhere in the tree, keeping the same references when the
  // Id is not present so React does not re-render untouched branches.
  updateNodeTree = function updateNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
    update: NodeUpdate,
  ): readonly DomainTypes.ShowcaseNode[] {
    return treeOps.updateTree(nodes, nodeId, update);
  },
  // Apply a batch of just-added children under their parent, anywhere in the tree,
  // From the server's rows — no full refetch.
  // oxlint-disable-next-line eslint/max-lines-per-function -- structural walk mirrors the other tree mutators.
  appendChildren = function appendChildren(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number,
    added: readonly DomainTypes.ShowcaseNode[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const next = nodes.map((node) => {
      if (node.id === parentId) {
        return { ...node, children: [...node.children, ...added] };
      }
      if (node.children.length === 0) {
        return node;
      }
      const children = appendChildren(node.children, parentId, added);
      if (children === node.children) {
        return node;
      }
      return { ...node, children };
    });
    if (isNodeListChanged(nodes, next)) {
      return next;
    }
    return nodes;
  },
  removeNodeTree = function removeNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
  ): readonly DomainTypes.ShowcaseNode[] {
    return treeOps.removeTree(nodes, nodeId);
  },
  // Put a parent's children into the given id order, keeping any node the caller
  // Omitted at the end (defensive: the server rejects a partial list anyway).
  applyChildOrder = function applyChildOrder(
    children: readonly DomainTypes.ShowcaseNode[],
    orderedIds: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const byId = new Map(children.map((node) => [node.id, node]));
    for (const nodeId of orderedIds) {
      byId.delete(nodeId);
    }
    {
      const ordered = orderedIds
        .map((nodeId) => children.find((node) => node.id === nodeId))
        .filter((node): node is DomainTypes.ShowcaseNode => Boolean(node));
      return [...ordered, ...byId.values()];
    }
  },
  // Apply a reorder to the local tree without refetching: the top level when the
  // Parent is undefined, otherwise the matching parent's children.
  reorderNodeTree = function reorderNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    orderedIds: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      return applyChildOrder(nodes, orderedIds);
    }
    return updateNodeTree(nodes, parentId, (parent) => {
      const updatedNode = {
        ...parent,
        children: applyChildOrder(parent.children, orderedIds),
      };
      return updatedNode;
    });
  },
  // Insert one already-removed node under a parent at `index` (the final
  // Zero-based position). The top level is `parentId === undefined`.
  insertNodeTree = function insertNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    { index, node, parentId }: InsertNodeTreeOptions,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      const next = [...nodes];
      next.splice(Math.max(0, Math.min(index, next.length)), 0, node);
      return next;
    }
    return updateNodeTree(nodes, parentId, (parent) => {
      const children = [...parent.children];
      children.splice(Math.max(0, Math.min(index, children.length)), 0, node);
      return { ...parent, children };
    });
  },
  canMoveNodeToParent = function canMoveNodeToParent(
    index: Readonly<ReturnType<typeof buildShowcaseTreeIndex>>,
    nodeId: number,
    parentId: number | undefined,
  ): boolean {
    if (parentId === undefined) {
      return true;
    }
    return !findNodeIdPathFromIndex(index, parentId).includes(nodeId);
  },
  // Reparent one node without refetching: remove it from wherever it sits, then
  // Insert it under `parentId` at the final index.
  moveNodeTree = function moveNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    { index, nodeId, parentId }: MoveNodeTreeOptions,
  ): readonly DomainTypes.ShowcaseNode[] {
    const treeIndex = buildShowcaseTreeIndex(nodes),
      node = findNodeByIdFromIndex(treeIndex, nodeId);
    if (!node || !canMoveNodeToParent(treeIndex, nodeId, parentId)) {
      return nodes;
    }
    return insertNodeTree(removeNodeTree(nodes, nodeId), {
      index,
      node,
      parentId,
    });
  },
  // The final index for appending a node to a sibling list that may still hold
  // It. The server's `position` counts the list after the source is removed, so
  // Both drag drops and the move dialog share this one calculation.
  appendPositionFor = function appendPositionFor(
    children: readonly DomainTypes.ShowcaseNode[] | undefined,
    nodeId: number,
  ): number {
    return (children ?? []).filter((child) => child.id !== nodeId).length;
  },
  // Mark one Note owned or not owned everywhere the tree shows it: its note
  // Leaves. Returns the same tree when the note is absent or already matches.
  setNoteOwned = function setNoteOwned(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
    noteId: number,
    isOwned: boolean,
  ): readonly DomainTypes.ShowcaseNode[] {
    return treeOps.setOwnedTree(nodes, noteId, isOwned);
  },
  showcaseTreeMutateModule = {
    appendChildren,
    appendPositionFor,
    applyChildOrder,
    moveNodeTree,
    removeNodeTree,
    reorderNodeTree,
    setNoteOwned,
    updateNodeTree,
  };

export default showcaseTreeMutateModule;
