import type DomainTypes from "../types/domain";
import type ShowcaseScreenDragTypes from "./showcase-screen-drag-types";
import showcaseTreeModule from "./showcase-tree";

type DragPlacement = ShowcaseScreenDragTypes["DragPlacement"];
type DragState = ShowcaseScreenDragTypes["DragState"];
type DragTarget = ShowcaseScreenDragTypes["DragTarget"];

const {
    findNodeById: findNodeByIdRawSolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
  } = showcaseTreeModule,
  // Narrow the shared walker's id to the screen's non-undefined state.
  findNodeByIdSolid = function findNodeByIdSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    nodeIdSolid: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (nodeIdSolid === undefined) {
      return undefined;
    }
    return findNodeByIdRawSolid(nodesSolid, nodeIdSolid);
  },
  placementWordSolid = function placementWordSolid(
    placementSolid: DragPlacement,
    isCapitalizedSolid: boolean,
  ): string {
    if (placementSolid === "after") {
      if (isCapitalizedSolid) {
        return "After";
      }
      return "after";
    }

    if (isCapitalizedSolid) {
      return "Before";
    }
    return "before";
  },
  nodeLabelByIdSolid = function nodeLabelByIdSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    nodeIdSolid: number | undefined,
  ): string {
    return showcaseNodeLabelSolid(findNodeByIdSolid(nodesSolid, nodeIdSolid));
  },
  springOutcomeLabelSolid = function springOutcomeLabelSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    stateSolid: DragState,
  ): string | undefined {
    if (stateSolid.springId === undefined) {
      return undefined;
    }

    return `Hold to open “${nodeLabelByIdSolid(nodesSolid, stateSolid.springId)}” · release appends`;
  },
  drawerTargetPlacementLabelSolid = function drawerTargetPlacementLabelSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    drawerIdSolid: number | undefined,
    targetSolid: DragTarget,
  ): string {
    const groupLabelSolid = nodeLabelByIdSolid(nodesSolid, drawerIdSolid),
      childLabelSolid = nodeLabelByIdSolid(nodesSolid, targetSolid.childId),
      wordSolid = placementWordSolid(targetSolid.placement, false);

    return `Inside “${groupLabelSolid}” · ${wordSolid} “${childLabelSolid}”`;
  },
  drawerOutcomeLabelSolid = function drawerOutcomeLabelSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    stateSolid: DragState,
  ): string {
    const targetSolid = stateSolid.drawerTarget;

    if (!targetSolid) {
      return "";
    }

    if (targetSolid.placement === "into") {
      return `Into “${nodeLabelByIdSolid(nodesSolid, targetSolid.parentId)}” · end`;
    }

    return drawerTargetPlacementLabelSolid(
      nodesSolid,
      stateSolid.drawerId,
      targetSolid,
    );
  },
  targetOutcomeLabelSolid = function targetOutcomeLabelSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    targetSolid: DragTarget,
  ): string {
    if (targetSolid.placement === "into") {
      return `Into “${nodeLabelByIdSolid(nodesSolid, targetSolid.nodeId)}” · end`;
    }

    const wordSolid = placementWordSolid(targetSolid.placement, true);

    return `${wordSolid} “${nodeLabelByIdSolid(nodesSolid, targetSolid.nodeId)}”`;
  },
  fallbackDragOutcomeLabelSolid = function fallbackDragOutcomeLabelSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    stateSolid: DragState,
  ): string {
    if (stateSolid.drawerId !== undefined) {
      return `Inside “${nodeLabelByIdSolid(nodesSolid, stateSolid.drawerId)}” · between rows to place precisely`;
    }

    return `Moving “${nodeLabelByIdSolid(nodesSolid, stateSolid.sourceId)}” · edges reorder, middle nests`;
  },
  // The canvas-level outcome line for an in-flight drag. It reads the tree that
  // Is on screen, so a level that vanished mid-drag falls back to a plain label.
  dragOutcomeLabelSolid = function dragOutcomeLabelSolid(
    stateSolid: DragState | undefined,
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
  ): string {
    if (!stateSolid) {
      return "";
    }
    const springLabelSolid = springOutcomeLabelSolid(nodesSolid, stateSolid);
    if (springLabelSolid !== undefined) {
      return springLabelSolid;
    }
    if (stateSolid.drawerTarget) {
      return drawerOutcomeLabelSolid(nodesSolid, stateSolid);
    }
    if (stateSolid.target) {
      return targetOutcomeLabelSolid(nodesSolid, stateSolid.target);
    }
    return fallbackDragOutcomeLabelSolid(nodesSolid, stateSolid);
  },
  showcaseScreenDragLabelsModuleSolid = {
    dragOutcomeLabel: dragOutcomeLabelSolid,
    findNodeById: findNodeByIdSolid,
  };

export default showcaseScreenDragLabelsModuleSolid;
