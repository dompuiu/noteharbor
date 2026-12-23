import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";

const { findNodeById } = showcaseScreenModule,
  findParent = function findParent(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (parentId === undefined) {
      return undefined;
    }
    return findNodeById(nodes, parentId);
  },
  siblingsOf = function siblingsOf(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    parent: DomainTypes.ShowcaseNode | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      return nodes;
    }
    return parent?.children ?? [];
  },
  insertionPoint = function insertionPoint(
    existingIds: readonly number[],
    afterId: number | undefined,
  ): number {
    if (afterId === undefined) {
      return existingIds.length;
    }
    const anchor = existingIds.indexOf(afterId);
    if (anchor === -1) {
      return existingIds.length;
    }
    return anchor + 1;
  },
  // Put freshly created nodes immediately after the item the menu named, or at
  // The end of the parent. The server appends on create, so an insert-after is
  // A follow-up reorder of the whole sibling list.
  placedIds = function placedIds({
    afterId,
    createdIds,
    nodes,
    parentId,
  }: {
    readonly afterId: number | undefined;
    readonly createdIds: readonly number[];
    readonly nodes: readonly DomainTypes.ShowcaseNode[];
    readonly parentId: number | undefined;
  }): readonly number[] {
    const parent = findParent(nodes, parentId),
      siblings = siblingsOf(nodes, parentId, parent),
      existingIds = siblings
        .map((node) => node.id)
        .filter((nodeId) => !createdIds.includes(nodeId)),
      insertAt = insertionPoint(existingIds, afterId);

    return [
      ...existingIds.slice(0, insertAt),
      ...createdIds,
      ...existingIds.slice(insertAt),
    ];
  },
  showcaseTreePlacementModule = { placedIds };

export default showcaseTreePlacementModule;
