/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements -- single DFS index build; splitting would obscure the walk. */
import type DomainTypes from "../types/domain";

interface ShowcaseTreeIndexEntry {
  readonly node: DomainTypes.ShowcaseNode;
  readonly noteCount: number;
  readonly parentId: number | undefined;
  readonly path: readonly number[];
}

interface ShowcaseTreeIndex {
  readonly byId: Readonly<Record<number, ShowcaseTreeIndexEntry | undefined>>;
  readonly noteNodeIdByNoteId: Readonly<Record<number, number | undefined>>;
  readonly roots: readonly DomainTypes.ShowcaseNode[];
}

const buildShowcaseTreeIndex = function buildShowcaseTreeIndex(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): ShowcaseTreeIndex {
    const byId: Record<number, ShowcaseTreeIndexEntry | undefined> = {},
      noteNodeIdByNoteId: Record<number, number | undefined> = {},
      roots = nodes ?? [],
      visitNode = function visitNode(
        node: DomainTypes.ShowcaseNode,
        parentId: number | undefined,
        path: readonly number[],
      ): number {
        const nodePath = [...path, node.id];
        let noteCount = 0;

        if (node.node_type === "note") {
          noteCount = 1;
          const noteId = node.note?.id;
          if (noteId !== undefined) {
            noteNodeIdByNoteId[noteId] = node.id;
          }
        }

        for (const child of node.children) {
          noteCount += visitNode(child, node.id, nodePath);
        }

        byId[node.id] = { node, noteCount, parentId, path: nodePath };
        return noteCount;
      };

    for (const node of roots) {
      visitNode(node, undefined, []);
    }

    return { byId, noteNodeIdByNoteId, roots };
  },
  findNodeByIdFromIndex = function findNodeByIdFromIndex(
    index: Readonly<ShowcaseTreeIndex>,
    nodeId: number,
  ): DomainTypes.ShowcaseNode | undefined {
    return index.byId[nodeId]?.node;
  },
  findNodeIdPathFromIndex = function findNodeIdPathFromIndex(
    index: Readonly<ShowcaseTreeIndex>,
    nodeId: number,
  ): readonly number[] {
    return index.byId[nodeId]?.path ?? [];
  },
  findNodePathFromIndex = function findNodePathFromIndex(
    index: Readonly<ShowcaseTreeIndex>,
    nodeId: number,
  ): readonly DomainTypes.ShowcaseNode[] {
    const path = index.byId[nodeId]?.path;
    if (!path) {
      return [];
    }
    return path.flatMap((id) => {
      const node = index.byId[id]?.node;
      if (!node) {
        return [];
      }
      return [node];
    });
  },
  findParentIdFromIndex = function findParentIdFromIndex(
    index: Readonly<ShowcaseTreeIndex>,
    nodeId: number,
  ): number | undefined {
    return index.byId[nodeId]?.parentId;
  },
  findNodeIdForNoteFromIndex = function findNodeIdForNoteFromIndex(
    index: Readonly<ShowcaseTreeIndex>,
    noteId: number,
  ): number | undefined {
    return index.noteNodeIdByNoteId[noteId];
  },
  noteCountForNodeFromIndex = function noteCountForNodeFromIndex(
    index: Readonly<ShowcaseTreeIndex>,
    nodeId: number,
  ): number {
    return index.byId[nodeId]?.noteCount ?? 0;
  },
  showcaseTreeIndexModule = {
    buildShowcaseTreeIndex,
    findNodeByIdFromIndex,
    findNodeIdForNoteFromIndex,
    findNodeIdPathFromIndex,
    findNodePathFromIndex,
    findParentIdFromIndex,
    noteCountForNodeFromIndex,
  };

export default showcaseTreeIndexModule;
