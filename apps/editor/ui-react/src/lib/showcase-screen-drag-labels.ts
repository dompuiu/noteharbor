import type DomainTypes from "../types/domain";
import type ShowcaseScreenDragTypes from "./showcase-screen-drag-types";
import showcaseTreeModule from "./showcase-tree";

type DragPlacement = ShowcaseScreenDragTypes["DragPlacement"];
type DragState = ShowcaseScreenDragTypes["DragState"];
type DragTarget = ShowcaseScreenDragTypes["DragTarget"];

const { findNodeById: findNodeByIdRaw, showcaseNodeLabel } = showcaseTreeModule,
  // Narrow the shared walker's id to the screen's non-undefined state.
  findNodeById = function findNodeById(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (nodeId === undefined) {
      return undefined;
    }
    return findNodeByIdRaw(nodes, nodeId);
  },
  placementWord = function placementWord(
    placement: DragPlacement,
    isCapitalized: boolean,
  ): string {
    if (placement === "after") {
      if (isCapitalized) {
        return "After";
      }
      return "after";
    }

    if (isCapitalized) {
      return "Before";
    }
    return "before";
  },
  nodeLabelById = function nodeLabelById(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number | undefined,
  ): string {
    return showcaseNodeLabel(findNodeById(nodes, nodeId));
  },
  springOutcomeLabel = function springOutcomeLabel(
    nodes: readonly DomainTypes.ShowcaseNode[],
    state: DragState,
  ): string | undefined {
    if (state.springId === undefined) {
      return undefined;
    }

    return `Hold to open “${nodeLabelById(nodes, state.springId)}” · release appends`;
  },
  drawerTargetPlacementLabel = function drawerTargetPlacementLabel(
    nodes: readonly DomainTypes.ShowcaseNode[],
    drawerId: number | undefined,
    target: DragTarget,
  ): string {
    const groupLabel = nodeLabelById(nodes, drawerId),
      childLabel = nodeLabelById(nodes, target.childId),
      word = placementWord(target.placement, false);

    return `Inside “${groupLabel}” · ${word} “${childLabel}”`;
  },
  drawerOutcomeLabel = function drawerOutcomeLabel(
    nodes: readonly DomainTypes.ShowcaseNode[],
    state: DragState,
  ): string {
    const target = state.drawerTarget;

    if (!target) {
      return "";
    }

    if (target.placement === "into") {
      return `Into “${nodeLabelById(nodes, target.parentId)}” · end`;
    }

    return drawerTargetPlacementLabel(nodes, state.drawerId, target);
  },
  targetOutcomeLabel = function targetOutcomeLabel(
    nodes: readonly DomainTypes.ShowcaseNode[],
    target: DragTarget,
  ): string {
    if (target.placement === "into") {
      return `Into “${nodeLabelById(nodes, target.nodeId)}” · end`;
    }

    const word = placementWord(target.placement, true);

    return `${word} “${nodeLabelById(nodes, target.nodeId)}”`;
  },
  fallbackDragOutcomeLabel = function fallbackDragOutcomeLabel(
    nodes: readonly DomainTypes.ShowcaseNode[],
    state: DragState,
  ): string {
    if (state.drawerId !== undefined) {
      return `Inside “${nodeLabelById(nodes, state.drawerId)}” · between rows to place precisely`;
    }

    return `Moving “${nodeLabelById(nodes, state.sourceId)}” · edges reorder, middle nests`;
  },
  // The canvas-level outcome line for an in-flight drag. It reads the tree that
  // Is on screen, so a level that vanished mid-drag falls back to a plain label.
  dragOutcomeLabel = function dragOutcomeLabel(
    state: DragState | undefined,
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): string {
    if (!state) {
      return "";
    }

    const springLabel = springOutcomeLabel(nodes, state);

    if (springLabel !== undefined) {
      return springLabel;
    }

    if (state.drawerTarget) {
      return drawerOutcomeLabel(nodes, state);
    }

    if (state.target) {
      return targetOutcomeLabel(nodes, state.target);
    }

    return fallbackDragOutcomeLabel(nodes, state);
  },
  showcaseScreenDragLabelsModule = {
    dragOutcomeLabel,
    findNodeById,
  };

export default showcaseScreenDragLabelsModule;
