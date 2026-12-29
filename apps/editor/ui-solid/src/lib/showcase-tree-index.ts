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

const buildShowcaseTreeIndexSolid = function buildShowcaseTreeIndexSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): ShowcaseTreeIndex {
    const byIdSolid: Record<number, ShowcaseTreeIndexEntry | undefined> = {},
      noteNodeIdByNoteIdSolid: Record<number, number | undefined> = {},
      rootsSolid = nodesSolid ?? [],
      visitNodeSolid = function visitNodeSolid(
        nodeSolid: DomainTypes.ShowcaseNode,
        parentIdSolid: number | undefined,
        pathSolid: readonly number[],
      ): number {
        const nodePathSolid = [...pathSolid, nodeSolid.id];
        let noteCountSolid = 0;

        if (nodeSolid.node_type === "note") {
          noteCountSolid = 1;
          const noteIdSolid = nodeSolid.note?.id;
          if (noteIdSolid !== undefined) {
            noteNodeIdByNoteIdSolid[noteIdSolid] = nodeSolid.id;
          }
        }

        for (const childSolid of nodeSolid.children) {
          noteCountSolid += visitNodeSolid(
            childSolid,
            nodeSolid.id,
            nodePathSolid,
          );
        }

        byIdSolid[nodeSolid.id] = {
          node: nodeSolid,
          noteCount: noteCountSolid,
          parentId: parentIdSolid,
          path: nodePathSolid,
        };
        return noteCountSolid;
      };

    for (const nodeSolid of rootsSolid) {
      visitNodeSolid(nodeSolid, undefined, []);
    }

    return {
      byId: byIdSolid,
      noteNodeIdByNoteId: noteNodeIdByNoteIdSolid,
      roots: rootsSolid,
    };
  },
  findNodeByIdFromIndexSolid = function findNodeByIdFromIndexSolid(
    indexSolid: Readonly<ShowcaseTreeIndex>,
    nodeIdSolid: number,
  ): DomainTypes.ShowcaseNode | undefined {
    return indexSolid.byId[nodeIdSolid]?.node;
  },
  findNodeIdPathFromIndexSolid = function findNodeIdPathFromIndexSolid(
    indexSolid: Readonly<ShowcaseTreeIndex>,
    nodeIdSolid: number,
  ): readonly number[] {
    return indexSolid.byId[nodeIdSolid]?.path ?? [];
  },
  findNodePathFromIndexSolid = function findNodePathFromIndexSolid(
    indexSolid: Readonly<ShowcaseTreeIndex>,
    nodeIdSolid: number,
  ): readonly DomainTypes.ShowcaseNode[] {
    const pathSolid = indexSolid.byId[nodeIdSolid]?.path;
    if (!pathSolid) {
      return [];
    }
    return pathSolid.flatMap((idSolid) => {
      const nodeSolid = indexSolid.byId[idSolid]?.node;
      if (!nodeSolid) {
        return [];
      }
      return [nodeSolid];
    });
  },
  findParentIdFromIndexSolid = function findParentIdFromIndexSolid(
    indexSolid: Readonly<ShowcaseTreeIndex>,
    nodeIdSolid: number,
  ): number | undefined {
    return indexSolid.byId[nodeIdSolid]?.parentId;
  },
  findNodeIdForNoteFromIndexSolid = function findNodeIdForNoteFromIndexSolid(
    indexSolid: Readonly<ShowcaseTreeIndex>,
    noteIdSolid: number,
  ): number | undefined {
    return indexSolid.noteNodeIdByNoteId[noteIdSolid];
  },
  noteCountForNodeFromIndexSolid = function noteCountForNodeFromIndexSolid(
    indexSolid: Readonly<ShowcaseTreeIndex>,
    nodeIdSolid: number,
  ): number {
    return indexSolid.byId[nodeIdSolid]?.noteCount ?? 0;
  },
  showcaseTreeIndexModuleSolid = {
    buildShowcaseTreeIndex: buildShowcaseTreeIndexSolid,
    findNodeByIdFromIndex: findNodeByIdFromIndexSolid,
    findNodeIdForNoteFromIndex: findNodeIdForNoteFromIndexSolid,
    findNodeIdPathFromIndex: findNodeIdPathFromIndexSolid,
    findNodePathFromIndex: findNodePathFromIndexSolid,
    findParentIdFromIndex: findParentIdFromIndexSolid,
    noteCountForNodeFromIndex: noteCountForNodeFromIndexSolid,
  };

export default showcaseTreeIndexModuleSolid;
