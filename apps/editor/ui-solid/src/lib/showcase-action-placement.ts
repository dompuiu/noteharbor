/* oxlint-disable eslint/max-lines-per-function -- The showcase-action-placement module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface MoveOrigin {
  readonly previousIndex: number;
  readonly previousParentId: number | undefined;
}

const { findNodeById: findNodeByIdSolid } = showcaseScreenModule,
  {
    appendPositionFor: appendPositionForSolid,
    findNodeIdPath: findNodeIdPathSolid,
    findParentId: findParentIdSolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
  } = showcaseTreeModule,
  siblingsUnderSolid = function siblingsUnderSolid(
    previousSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentIdSolid === undefined) {
      return previousSolid;
    }
    return findNodeByIdSolid(previousSolid, parentIdSolid)?.children ?? [];
  },
  // Client-side mirror of the move endpoint's placement rules. It keeps an
  // Impossible move from touching the canvas at all; the server stays the
  // Authority for anything this cannot see.
  placementSourceErrorSolid = function placementSourceErrorSolid(
    sourceSolid: DomainTypes.ShowcaseNode,
    parentIdSolid: number | undefined,
  ): string {
    if (sourceSolid.node_type === "category" && parentIdSolid !== undefined) {
      return "A category placement stays at the top level.";
    }

    if (sourceSolid.node_type !== "category" && parentIdSolid === undefined) {
      return "That card needs a category or grouping.";
    }

    return "";
  },
  doesParentCycleSolid = function doesParentCycleSolid(
    parentSolid: DomainTypes.ShowcaseNode,
    sourceSolid: DomainTypes.ShowcaseNode,
    currentSolid: readonly DomainTypes.ShowcaseNode[],
  ): boolean {
    return (
      parentSolid.id === sourceSolid.id ||
      findNodeIdPathSolid(currentSolid, parentSolid.id).includes(sourceSolid.id)
    );
  },
  placementParentErrorSolid = function placementParentErrorSolid(
    sourceSolid: DomainTypes.ShowcaseNode,
    parentIdSolid: number,
    currentSolid: readonly DomainTypes.ShowcaseNode[],
  ): string {
    const parentSolid = findNodeByIdSolid(currentSolid, parentIdSolid);

    if (
      !parentSolid ||
      (parentSolid.node_type !== "grouping" &&
        parentSolid.node_type !== "category")
    ) {
      return "That level can't hold items.";
    }
    if (doesParentCycleSolid(parentSolid, sourceSolid, currentSolid)) {
      return "A grouping can't move inside itself.";
    }
    return "";
  },
  resolveMoveDestinationSolid = function resolveMoveDestinationSolid(
    previousSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (parentIdSolid === undefined) {
      return undefined;
    }

    return findNodeByIdSolid(previousSolid, parentIdSolid);
  },
  moveOriginSolid = function moveOriginSolid(
    previousSolid: readonly DomainTypes.ShowcaseNode[],
    sourceIdSolid: number,
  ): MoveOrigin {
    const previousParentIdSolid = findParentIdSolid(
        previousSolid,
        sourceIdSolid,
      ),
      previousSiblingsSolid = siblingsUnderSolid(
        previousSolid,
        previousParentIdSolid,
      );

    return {
      previousIndex: previousSiblingsSolid.findIndex(
        (nodeSolid) => nodeSolid.id === sourceIdSolid,
      ),
      previousParentId: previousParentIdSolid,
    };
  },
  moveAnnouncementSolid = function moveAnnouncementSolid(
    destinationSolid: DomainTypes.ShowcaseNode | undefined,
    sourceSolid: DomainTypes.ShowcaseNode,
  ): string {
    let textSolid = "to the top level";

    if (destinationSolid) {
      textSolid = `into “${destinationSolid.name}”`;
    }

    return `Moved “${showcaseNodeLabelSolid(sourceSolid)}” ${textSolid}.`;
  },
  groupingDestinationIdSolid = function groupingDestinationIdSolid(
    currentSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number,
  ): number | undefined {
    if (
      findNodeByIdSolid(currentSolid, parentIdSolid)?.node_type !== "grouping"
    ) {
      return undefined;
    }
    return findParentIdSolid(currentSolid, parentIdSolid);
  },
  groupingMoveOutTargetSolid = function groupingMoveOutTargetSolid(
    currentSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number,
    nodeIdSolid: number,
  ): { destinationId: number; position: number } | undefined {
    const destinationIdSolid = groupingDestinationIdSolid(
      currentSolid,
      parentIdSolid,
    );

    if (destinationIdSolid === undefined) {
      return undefined;
    }
    return {
      destinationId: destinationIdSolid,
      position: appendPositionForSolid(
        findNodeByIdSolid(currentSolid, destinationIdSolid)?.children ?? [],
        nodeIdSolid,
      ),
    };
  },
  showcaseActionPlacementModuleSolid = {
    groupingMoveOutTarget: groupingMoveOutTargetSolid,
    moveAnnouncement: moveAnnouncementSolid,
    moveOrigin: moveOriginSolid,
    placementParentError: placementParentErrorSolid,
    placementSourceError: placementSourceErrorSolid,
    resolveMoveDestination: resolveMoveDestinationSolid,
    siblingsUnder: siblingsUnderSolid,
  };

export default showcaseActionPlacementModuleSolid;
