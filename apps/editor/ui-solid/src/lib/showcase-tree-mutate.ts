/* oxlint-disable eslint/func-name-matching, eslint/max-lines, eslint/max-lines-per-function, unicorn-js/consistent-arrow-return-style -- The showcase-tree-mutate module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import showcaseTreeIndexModule from "./showcase-tree-index";

type NodeUpdate = (
  nodeSolid: DomainTypes.ShowcaseNode,
) => DomainTypes.ShowcaseNode;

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
    buildShowcaseTreeIndex: buildShowcaseTreeIndexSolid,
    findNodeByIdFromIndex: findNodeByIdFromIndexSolid,
    findNodeIdPathFromIndex: findNodeIdPathFromIndexSolid,
  } = showcaseTreeIndexModule,
  isNodeListChangedSolid = function isNodeListChangedSolid(
    previousSolid: readonly DomainTypes.ShowcaseNode[],
    nextSolid: readonly DomainTypes.ShowcaseNode[],
  ): boolean {
    return (
      nextSolid.length !== previousSolid.length ||
      nextSolid.some(
        (nodeSolid, indexSolid) => nodeSolid !== previousSolid[indexSolid],
      )
    );
  },
  applyNoteOwnedFlagSolid = function applyNoteOwnedFlagSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    noteIdSolid: number,
    isOwnedSolid: boolean,
  ): DomainTypes.ShowcaseNode {
    if (
      nodeSolid.node_type === "note" &&
      nodeSolid.note?.id === noteIdSolid &&
      nodeSolid.note.owned !== isOwnedSolid
    ) {
      return { ...nodeSolid, note: { ...nodeSolid.note, owned: isOwnedSolid } };
    }
    return nodeSolid;
  },
  treeOpsSolid = {
    removeChildren: function removeChildrenSolid(
      nodeSolid: DomainTypes.ShowcaseNode,
      nodeIdSolid: number,
    ): DomainTypes.ShowcaseNode {
      if (nodeSolid.children.length === 0) {
        return nodeSolid;
      }
      const childrenSolid = treeOpsSolid.removeTree(
        nodeSolid.children,
        nodeIdSolid,
      );
      if (childrenSolid === nodeSolid.children) {
        return nodeSolid;
      }
      return { ...nodeSolid, children: childrenSolid };
    },
    removeTree: function removeTreeSolid(
      nodesSolid: readonly DomainTypes.ShowcaseNode[],
      nodeIdSolid: number,
    ): readonly DomainTypes.ShowcaseNode[] {
      const nextSolid = nodesSolid
        .filter((nodeSolid) => nodeSolid.id !== nodeIdSolid)
        .map((nodeSolid) =>
          treeOpsSolid.removeChildren(nodeSolid, nodeIdSolid),
        );
      if (isNodeListChangedSolid(nodesSolid, nextSolid)) {
        return nextSolid;
      }
      return nodesSolid;
    },
    setOwnedNode: function setOwnedNodeSolid(
      nodeSolid: DomainTypes.ShowcaseNode,
      noteIdSolid: number,
      isOwnedSolid: boolean,
    ): DomainTypes.ShowcaseNode {
      const ownedNodeSolid = applyNoteOwnedFlagSolid(
        nodeSolid,
        noteIdSolid,
        isOwnedSolid,
      );
      if (nodeSolid.children.length === 0) {
        return ownedNodeSolid;
      }
      {
        const childrenSolid = treeOpsSolid.setOwnedTree(
          nodeSolid.children,
          noteIdSolid,
          isOwnedSolid,
        );
        if (childrenSolid === nodeSolid.children) {
          return ownedNodeSolid;
        }
        return { ...ownedNodeSolid, children: childrenSolid };
      }
    },
    setOwnedTree: function setOwnedTreeSolid(
      nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
      noteIdSolid: number,
      isOwnedSolid: boolean,
    ): readonly DomainTypes.ShowcaseNode[] {
      const listSolid = nodesSolid ?? [],
        nextSolid = listSolid.map((nodeSolid) =>
          treeOpsSolid.setOwnedNode(nodeSolid, noteIdSolid, isOwnedSolid),
        );
      if (isNodeListChangedSolid(listSolid, nextSolid)) {
        return nextSolid;
      }
      return listSolid;
    },
    updateChildren: function updateChildrenSolid(
      nodeSolid: DomainTypes.ShowcaseNode,
      nodeIdSolid: number,
      updateSolid: NodeUpdate,
    ): DomainTypes.ShowcaseNode | undefined {
      if (nodeSolid.id === nodeIdSolid) {
        return updateSolid(nodeSolid);
      }
      if (nodeSolid.children.length === 0) {
        return undefined;
      }
      const childrenSolid = treeOpsSolid.updateTree(
        nodeSolid.children,
        nodeIdSolid,
        updateSolid,
      );
      if (childrenSolid === nodeSolid.children) {
        return undefined;
      }
      return { ...nodeSolid, children: childrenSolid };
    },
    updateTree: function updateTreeSolid(
      nodesSolid: readonly DomainTypes.ShowcaseNode[],
      nodeIdSolid: number,
      updateSolid: NodeUpdate,
    ): readonly DomainTypes.ShowcaseNode[] {
      const nextSolid = nodesSolid.map(
        (nodeSolid) =>
          treeOpsSolid.updateChildren(nodeSolid, nodeIdSolid, updateSolid) ??
          nodeSolid,
      );
      if (isNodeListChangedSolid(nodesSolid, nextSolid)) {
        return nextSolid;
      }
      return nodesSolid;
    },
  },
  // Replace one node anywhere in the tree, keeping the same references when the
  // Id is not present so React does not re-render untouched branches.
  updateNodeTreeSolid = function updateNodeTreeSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    nodeIdSolid: number,
    updateSolid: NodeUpdate,
  ): readonly DomainTypes.ShowcaseNode[] {
    return treeOpsSolid.updateTree(nodesSolid, nodeIdSolid, updateSolid);
  },
  // Apply a batch of just-added children under their parent, anywhere in the tree,
  // From the server's rows — no full refetch.
  // oxlint-disable-next-line eslint/max-lines-per-function -- structural walk mirrors the other tree mutators.
  appendChildrenSolid = function appendChildrenSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number,
    addedSolid: readonly DomainTypes.ShowcaseNode[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const nextSolid = nodesSolid.map((nodeSolid) => {
      if (nodeSolid.id === parentIdSolid) {
        return {
          ...nodeSolid,
          children: [...nodeSolid.children, ...addedSolid],
        };
      }
      if (nodeSolid.children.length === 0) {
        return nodeSolid;
      }
      const childrenSolid = appendChildrenSolid(
        nodeSolid.children,
        parentIdSolid,
        addedSolid,
      );
      if (childrenSolid === nodeSolid.children) {
        return nodeSolid;
      }
      return { ...nodeSolid, children: childrenSolid };
    });
    if (isNodeListChangedSolid(nodesSolid, nextSolid)) {
      return nextSolid;
    }
    return nodesSolid;
  },
  removeNodeTreeSolid = function removeNodeTreeSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    nodeIdSolid: number,
  ): readonly DomainTypes.ShowcaseNode[] {
    return treeOpsSolid.removeTree(nodesSolid, nodeIdSolid);
  },
  // Put a parent's children into the given id order, keeping any node the caller
  // Omitted at the end (defensive: the server rejects a partial list anyway).
  applyChildOrderSolid = function applyChildOrderSolid(
    childrenSolid: readonly DomainTypes.ShowcaseNode[],
    orderedIdsSolid: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const byIdSolid = new Map(
      childrenSolid.map((nodeSolid) => [nodeSolid.id, nodeSolid]),
    );
    for (const nodeIdSolid of orderedIdsSolid) {
      byIdSolid.delete(nodeIdSolid);
    }
    {
      const orderedSolid = orderedIdsSolid
        .map((nodeIdSolid) =>
          childrenSolid.find((nodeSolid) => nodeSolid.id === nodeIdSolid),
        )
        .filter((nodeSolid): nodeSolid is DomainTypes.ShowcaseNode =>
          Boolean(nodeSolid),
        );
      return [...orderedSolid, ...byIdSolid.values()];
    }
  },
  // Apply a reorder to the local tree without refetching: the top level when the
  // Parent is undefined, otherwise the matching parent's children.
  reorderNodeTreeSolid = function reorderNodeTreeSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number | undefined,
    orderedIdsSolid: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentIdSolid === undefined) {
      return applyChildOrderSolid(nodesSolid, orderedIdsSolid);
    }
    return updateNodeTreeSolid(nodesSolid, parentIdSolid, (parentSolid) => {
      const updatedNodeSolid = {
        ...parentSolid,
        children: applyChildOrderSolid(parentSolid.children, orderedIdsSolid),
      };
      return updatedNodeSolid;
    });
  },
  // Insert one already-removed node under a parent at `index` (the final
  // Zero-based position). The top level is `parentId === undefined`.
  insertNodeTreeSolid = function insertNodeTreeSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    {
      index: indexSolid,
      node: nodeSolid,
      parentId: parentIdSolid,
    }: InsertNodeTreeOptions,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentIdSolid === undefined) {
      const nextSolid = [...nodesSolid];
      nextSolid.splice(
        Math.max(0, Math.min(indexSolid, nextSolid.length)),
        0,
        nodeSolid,
      );
      return nextSolid;
    }
    return updateNodeTreeSolid(nodesSolid, parentIdSolid, (parentSolid) => {
      const childrenSolid = [...parentSolid.children];
      childrenSolid.splice(
        Math.max(0, Math.min(indexSolid, childrenSolid.length)),
        0,
        nodeSolid,
      );
      return { ...parentSolid, children: childrenSolid };
    });
  },
  canMoveNodeToParentSolid = function canMoveNodeToParentSolid(
    indexSolid: Readonly<ReturnType<typeof buildShowcaseTreeIndexSolid>>,
    nodeIdSolid: number,
    parentIdSolid: number | undefined,
  ): boolean {
    if (parentIdSolid === undefined) {
      return true;
    }
    return !findNodeIdPathFromIndexSolid(indexSolid, parentIdSolid).includes(
      nodeIdSolid,
    );
  },
  // Reparent one node without refetching: remove it from wherever it sits, then
  // Insert it under `parentId` at the final index.
  moveNodeTreeSolid = function moveNodeTreeSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    {
      index: indexSolid,
      nodeId: nodeIdSolid,
      parentId: parentIdSolid,
    }: MoveNodeTreeOptions,
  ): readonly DomainTypes.ShowcaseNode[] {
    const treeIndexSolid = buildShowcaseTreeIndexSolid(nodesSolid),
      nodeSolid = findNodeByIdFromIndexSolid(treeIndexSolid, nodeIdSolid);
    if (
      !nodeSolid ||
      !canMoveNodeToParentSolid(treeIndexSolid, nodeIdSolid, parentIdSolid)
    ) {
      return nodesSolid;
    }
    return insertNodeTreeSolid(removeNodeTreeSolid(nodesSolid, nodeIdSolid), {
      index: indexSolid,
      node: nodeSolid,
      parentId: parentIdSolid,
    });
  },
  // The final index for appending a node to a sibling list that may still hold
  // It. The server's `position` counts the list after the source is removed, so
  // Both drag drops and the move dialog share this one calculation.
  appendPositionForSolid = function appendPositionForSolid(
    childrenSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
    nodeIdSolid: number,
  ): number {
    return (childrenSolid ?? []).filter(
      (childSolid) => childSolid.id !== nodeIdSolid,
    ).length;
  },
  // Mark one Note owned or not owned everywhere the tree shows it: its note
  // Leaves. Returns the same tree when the note is absent or already matches.
  setNoteOwnedSolid = function setNoteOwnedSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
    noteIdSolid: number,
    isOwnedSolid: boolean,
  ): readonly DomainTypes.ShowcaseNode[] {
    return treeOpsSolid.setOwnedTree(nodesSolid, noteIdSolid, isOwnedSolid);
  },
  showcaseTreeMutateModuleSolid = {
    appendChildren: appendChildrenSolid,
    appendPositionFor: appendPositionForSolid,
    applyChildOrder: applyChildOrderSolid,
    moveNodeTree: moveNodeTreeSolid,
    removeNodeTree: removeNodeTreeSolid,
    reorderNodeTree: reorderNodeTreeSolid,
    setNoteOwned: setNoteOwnedSolid,
    updateNodeTree: updateNodeTreeSolid,
  };

export default showcaseTreeMutateModuleSolid;
