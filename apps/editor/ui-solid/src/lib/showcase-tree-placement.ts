import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";

interface PlacedIdsOptions {
  readonly afterId: number | undefined;
  readonly createdIds: readonly number[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly parentId: number | undefined;
}

const { findNodeById: findNodeByIdSolid } = showcaseScreenModule,
  findParentSolid = function findParentSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (parentIdSolid === undefined) {
      return undefined;
    }
    return findNodeByIdSolid(nodesSolid, parentIdSolid);
  },
  siblingsOfSolid = function siblingsOfSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number | undefined,
    parentSolid: DomainTypes.ShowcaseNode | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentIdSolid === undefined) {
      return nodesSolid;
    }
    return parentSolid?.children ?? [];
  },
  insertionPointSolid = function insertionPointSolid(
    existingIdsSolid: readonly number[],
    afterIdSolid: number | undefined,
  ): number {
    if (afterIdSolid === undefined) {
      return existingIdsSolid.length;
    }
    const anchorSolid = existingIdsSolid.indexOf(afterIdSolid);
    if (anchorSolid === -1) {
      return existingIdsSolid.length;
    }
    return anchorSolid + 1;
  },
  existingSiblingIdsSolid = function existingSiblingIdsSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number | undefined,
    createdIdsSolid: readonly number[],
  ): readonly number[] {
    const parentSolid = findParentSolid(nodesSolid, parentIdSolid),
      siblingsSolid = siblingsOfSolid(nodesSolid, parentIdSolid, parentSolid);
    return siblingsSolid
      .map((nodeSolid) => nodeSolid.id)
      .filter((nodeIdSolid) => !createdIdsSolid.includes(nodeIdSolid));
  },
  // Put freshly created nodes immediately after the item the menu named, or at
  // The end of the parent. The server appends on create, so an insert-after is
  // A follow-up reorder of the whole sibling list.
  placedIdsSolid = function placedIdsSolid({
    afterId: afterIdSolid,
    createdIds: createdIdsSolid,
    nodes: nodesSolid,
    parentId: parentIdSolid,
  }: PlacedIdsOptions): readonly number[] {
    const existingIdsSolid = existingSiblingIdsSolid(
        nodesSolid,
        parentIdSolid,
        createdIdsSolid,
      ),
      insertAtSolid = insertionPointSolid(existingIdsSolid, afterIdSolid);

    return [
      ...existingIdsSolid.slice(0, insertAtSolid),
      ...createdIdsSolid,
      ...existingIdsSolid.slice(insertAtSolid),
    ];
  },
  showcaseTreePlacementModuleSolid = { placedIds: placedIdsSolid };

export default showcaseTreePlacementModuleSolid;
