import type DomainTypes from "../types/domain";
import showcaseTreeWalkModule from "./showcase-tree-walk";

const { findNodeById, findNodeIdPath } = showcaseTreeWalkModule,
  // Replace one node anywhere in the tree, keeping the same references when the
  // Id is not present so React does not re-render untouched branches.
  updateNodeTree = function updateNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
    update: (node: DomainTypes.ShowcaseNode) => DomainTypes.ShowcaseNode,
  ): readonly DomainTypes.ShowcaseNode[] {
    const next = nodes.map((node) => {
      if (node.id === nodeId) {
        return update(node);
      }

      if (node.children.length > 0) {
        const children = updateNodeTree(node.children, nodeId, update);

        if (children !== node.children) {
          return { ...node, children };
        }
      }

      return node;
    });

    if (next.some((node, index) => node !== nodes[index])) {
      return next;
    }
    return nodes;
  },
  removeNodeTree = function removeNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
  ): readonly DomainTypes.ShowcaseNode[] {
    const next = nodes
      .filter((node) => node.id !== nodeId)
      .map((node) => {
        if (node.children.length === 0) {
          return node;
        }

        const children = removeNodeTree(node.children, nodeId);

        if (children === node.children) {
          return node;
        }

        return { ...node, children };
      });

    if (
      next.length === nodes.length &&
      next.every((node, index) => node === nodes[index])
    ) {
      return nodes;
    }
    return next;
  },
  // Apply a batch of just-added children under their parent, anywhere in the tree,
  // From the server's rows — no full refetch.
  appendChildren = function appendChildren(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number,
    added: readonly DomainTypes.ShowcaseNode[],
  ): readonly DomainTypes.ShowcaseNode[] {
    return nodes.map((node) => {
      if (node.id === parentId) {
        return { ...node, children: [...node.children, ...added] };
      }

      if (node.children.length > 0) {
        return {
          ...node,
          children: appendChildren(node.children, parentId, added),
        };
      }

      return node;
    });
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
      const returnValue = {
        ...parent,
        children: applyChildOrder(parent.children, orderedIds),
      };
      return returnValue;
    });
  },
  // Insert one already-removed node under a parent at `index` (the final
  // Zero-based position). The top level is `parentId === undefined`.
  insertNodeTree = function insertNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    {
      index,
      node,
      parentId,
    }: {
      readonly index: number;
      readonly node: DomainTypes.ShowcaseNode;
      readonly parentId: number | undefined;
    },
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
  // Reparent one node without refetching: remove it from wherever it sits, then
  // Insert it under `parentId` at the final index. A target inside the moved
  // Subtree is refused on the server, so the helper returns the tree untouched
  // Rather than silently duplicating the node.
  moveNodeTree = function moveNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    {
      index,
      nodeId,
      parentId,
    }: {
      readonly index: number;
      readonly nodeId: number;
      readonly parentId: number | undefined;
    },
  ): readonly DomainTypes.ShowcaseNode[] {
    const node = findNodeById(nodes, nodeId);

    if (!node) {
      return nodes;
    }

    if (parentId !== undefined) {
      const targetPath = findNodeIdPath(nodes, parentId);

      if (targetPath.includes(nodeId)) {
        return nodes;
      }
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
  // Leaves. The flag is the library record's, so one change repaints every card
  // In every Showcase that displays the same note.
  // Returns the same tree when the note is absent or already carries the flag.
  setNoteOwned = function setNoteOwned(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
    noteId: number,
    isOwned: boolean,
  ): readonly DomainTypes.ShowcaseNode[] {
    const list = nodes ?? [],
      next = list.map((node) => {
        let updated = node;

        if (
          node.node_type === "note" &&
          node.note?.id === noteId &&
          node.note.owned !== isOwned
        ) {
          updated = { ...node, note: { ...node.note, owned: isOwned } };
        }

        if (node.children.length > 0) {
          const children = setNoteOwned(node.children, noteId, isOwned);

          if (children !== node.children) {
            updated = { ...updated, children };
          }
        }

        return updated;
      });

    if (next.some((node, index) => node !== list[index])) {
      return next;
    }
    return list;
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
