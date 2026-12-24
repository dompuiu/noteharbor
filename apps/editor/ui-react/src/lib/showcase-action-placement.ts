import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface MoveOrigin {
  readonly previousIndex: number;
  readonly previousParentId: number | undefined;
}

const { findNodeById } = showcaseScreenModule,
  { appendPositionFor, findNodeIdPath, findParentId, showcaseNodeLabel } =
    showcaseTreeModule,
  siblingsUnder = function siblingsUnder(
    previous: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      return previous;
    }
    return findNodeById(previous, parentId)?.children ?? [];
  },
  // Client-side mirror of the move endpoint's placement rules. It keeps an
  // Impossible move from touching the canvas at all; the server stays the
  // Authority for anything this cannot see.
  placementSourceError = function placementSourceError(
    source: DomainTypes.ShowcaseNode,
    parentId: number | undefined,
  ): string {
    if (source.node_type === "category" && parentId !== undefined) {
      return "A category placement stays at the top level.";
    }

    if (source.node_type !== "category" && parentId === undefined) {
      return "That card needs a category or grouping.";
    }

    return "";
  },
  doesParentCycle = function doesParentCycle(
    parent: DomainTypes.ShowcaseNode,
    source: DomainTypes.ShowcaseNode,
    current: readonly DomainTypes.ShowcaseNode[],
  ): boolean {
    return (
      parent.id === source.id ||
      findNodeIdPath(current, parent.id).includes(source.id)
    );
  },
  placementParentError = function placementParentError(
    source: DomainTypes.ShowcaseNode,
    parentId: number,
    current: readonly DomainTypes.ShowcaseNode[],
  ): string {
    const parent = findNodeById(current, parentId);

    if (
      !parent ||
      (parent.node_type !== "grouping" && parent.node_type !== "category")
    ) {
      return "That level can't hold items.";
    }
    if (doesParentCycle(parent, source, current)) {
      return "A grouping can't move inside itself.";
    }
    return "";
  },
  resolveMoveDestination = function resolveMoveDestination(
    previous: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (parentId === undefined) {
      return undefined;
    }

    return findNodeById(previous, parentId);
  },
  moveOrigin = function moveOrigin(
    previous: readonly DomainTypes.ShowcaseNode[],
    sourceId: number,
  ): MoveOrigin {
    const previousParentId = findParentId(previous, sourceId),
      previousSiblings = siblingsUnder(previous, previousParentId);

    return {
      previousIndex: previousSiblings.findIndex((node) => node.id === sourceId),
      previousParentId,
    };
  },
  moveAnnouncement = function moveAnnouncement(
    destination: DomainTypes.ShowcaseNode | undefined,
    source: DomainTypes.ShowcaseNode,
  ): string {
    let text = "to the top level";

    if (destination) {
      text = `into “${destination.name}”`;
    }

    return `Moved “${showcaseNodeLabel(source)}” ${text}.`;
  },
  groupingDestinationId = function groupingDestinationId(
    current: readonly DomainTypes.ShowcaseNode[],
    parentId: number,
  ): number | undefined {
    if (findNodeById(current, parentId)?.node_type !== "grouping") {
      return undefined;
    }
    return findParentId(current, parentId);
  },
  groupingMoveOutTarget = function groupingMoveOutTarget(
    current: readonly DomainTypes.ShowcaseNode[],
    parentId: number,
    nodeId: number,
  ): { destinationId: number; position: number } | undefined {
    const destinationId = groupingDestinationId(current, parentId);

    if (destinationId === undefined) {
      return undefined;
    }
    return {
      destinationId,
      position: appendPositionFor(
        findNodeById(current, destinationId)?.children ?? [],
        nodeId,
      ),
    };
  },
  showcaseActionPlacementModule = {
    groupingMoveOutTarget,
    moveAnnouncement,
    moveOrigin,
    placementParentError,
    placementSourceError,
    resolveMoveDestination,
    siblingsUnder,
  };

export default showcaseActionPlacementModule;
