import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import showcaseActionPlacementModule from "./showcase-action-placement";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface ShowcaseMoveContext {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface MoveOrigin {
  readonly previousIndex: number;
  readonly previousParentId: number | undefined;
}

interface MoveAttempt {
  readonly destination: DomainTypes.ShowcaseNode | undefined;
  readonly origin: MoveOrigin;
  readonly parentId: number | undefined;
  readonly previous: readonly DomainTypes.ShowcaseNode[];
  readonly source: DomainTypes.ShowcaseNode;
  readonly sourceId: number;
}

interface MoveCompletionOptions extends MoveAttempt {
  readonly silent: boolean;
}

interface MoveNodePosition {
  readonly parentId: number | undefined;
  readonly position: number;
  readonly sourceId: number;
}

interface MoveNodeOptions extends MoveNodePosition {
  readonly silent?: boolean;
}

interface StartMoveOptions extends MoveNodePosition {
  readonly previous: readonly DomainTypes.ShowcaseNode[];
  readonly source: DomainTypes.ShowcaseNode;
}

interface ShowcaseMoveActions {
  readonly handleMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean>;
  readonly handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
}

const {
    groupingMoveOutTarget,
    moveAnnouncement,
    moveOrigin,
    placementParentError,
    placementSourceError,
    resolveMoveDestination,
  } = showcaseActionPlacementModule,
  { moveNode } = apiModule,
  { findNodeById, focusShowcaseControl } = showcaseScreenModule,
  { findParentId, moveNodeTree } = showcaseTreeModule,
  // Client-side mirror of the move endpoint's placement rules. It keeps an
  // Impossible move from touching the canvas at all; the server stays the
  // Authority for anything this cannot see.
  placementErrorForSource = function placementErrorForSource(
    source: DomainTypes.ShowcaseNode,
    request: MoveNodePosition,
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): string {
    const sourceError = placementSourceError(source, request.parentId);
    if (sourceError) {
      return sourceError;
    }
    if (request.parentId !== undefined) {
      return placementParentError(source, request.parentId, nodes);
    }
    return "";
  },
  movePlacementError = function movePlacementError(
    context: ShowcaseMoveContext,
    request: MoveNodePosition,
  ): string {
    const source = findNodeById(context.nodesRef.current, request.sourceId);
    if (!source) {
      return "The card is no longer here.";
    }
    return placementErrorForSource(source, request, context.nodesRef.current);
  },
  doesRejectMove = function doesRejectMove(
    context: ShowcaseMoveContext,
    message: string,
  ): false {
    context.setActionError(message);
    context.setAnnouncement(`Move refused. ${message}`);
    context.toastHost?.current?.show(message, "danger");
    return false;
  },
  applyOptimisticMove = function applyOptimisticMove(
    context: ShowcaseMoveContext,
    request: MoveNodePosition,
  ): void {
    context.setNodes((current) => {
      const next = moveNodeTree(current, {
        index: request.position,
        nodeId: request.sourceId,
        parentId: request.parentId,
      });
      return next;
    });
  },
  attemptFromRequest = function attemptFromRequest(
    request: StartMoveOptions,
    destination: DomainTypes.ShowcaseNode | undefined,
    origin: MoveOrigin,
  ): MoveAttempt {
    return {
      destination,
      origin,
      parentId: request.parentId,
      previous: request.previous,
      source: request.source,
      sourceId: request.sourceId,
    };
  },
  completeStartMove = function completeStartMove(
    context: ShowcaseMoveContext,
    request: StartMoveOptions,
  ): MoveAttempt | false {
    const placementError = movePlacementError(context, request);
    if (placementError) {
      return doesRejectMove(context, placementError);
    }
    {
      const destination = resolveMoveDestination(
          request.previous,
          request.parentId,
        ),
        origin = moveOrigin(request.previous, request.sourceId);

      applyOptimisticMove(context, request);
      return attemptFromRequest(request, destination, origin);
    }
  },
  startMove = function startMove(
    context: ShowcaseMoveContext,
    request: MoveNodePosition,
  ): MoveAttempt | false {
    const previous = context.nodesRef.current,
      source = findNodeById(previous, request.sourceId);
    if (!source) {
      return false;
    }
    return completeStartMove(context, {
      ...request,
      previous,
      source,
    });
  },
  focusMovedParent = function focusMovedParent(
    context: ShowcaseMoveContext,
    parentId: number | undefined,
  ): void {
    if (parentId !== undefined) {
      focusShowcaseControl(
        context.sectionRef,
        `[data-showcase-node-id="${parentId}"]`,
      );
    }
  },
  doesReportMoveFailure = function doesReportMoveFailure(
    context: ShowcaseMoveContext,
    previous: readonly DomainTypes.ShowcaseNode[],
    error: unknown,
  ): false {
    context.setNodes(previous);
    context.reportActionError(error, "Could not move the item.");
    return false;
  },
  doesCompleteMove = function doesCompleteMove(
    context: ShowcaseMoveContext,
    options: MoveCompletionOptions,
    undo: () => void,
  ): boolean {
    context.setActionError("");
    if (options.silent) {
      context.setAnnouncement("Move undone.");
      return true;
    }
    const message = moveAnnouncement(options.destination, options.source);

    context.setAnnouncement(message);
    context.toastHost?.current?.show(message, "success", {
      label: "Undo",
      onClick: undo,
    });
    focusMovedParent(context, options.parentId);
    return true;
  },
  performMoveUndo = function performMoveUndo(
    context: ShowcaseMoveContext,
    attempt: MoveAttempt,
    doesPerform: (
      context: ShowcaseMoveContext,
      request: MoveNodeOptions,
    ) => Promise<boolean>,
  ): () => void {
    return (): void => {
      void doesPerform(context, {
        parentId: attempt.origin.previousParentId,
        position: attempt.origin.previousIndex,
        silent: true,
        sourceId: attempt.sourceId,
      });
    };
  },
  doesPerformNodeMove = async function doesPerformNodeMove(
    context: ShowcaseMoveContext,
    request: MoveNodeOptions,
  ): Promise<boolean> {
    const attempt = startMove(context, request);
    if (attempt === false) {
      return false;
    }
    try {
      await moveNode(request.sourceId, request.parentId, request.position);
    } catch (error) {
      return doesReportMoveFailure(context, attempt.previous, error);
    }
    return doesCompleteMove(
      context,
      { ...attempt, silent: request.silent ?? false },
      performMoveUndo(context, attempt, doesPerformNodeMove),
    );
  },
  shouldMoveNode = async function shouldMoveNode(
    context: ShowcaseMoveContext,
    request: MoveNodePosition,
  ): Promise<boolean> {
    return doesPerformNodeMove(context, request);
  },
  // The menu's one-level step out. A card inside a grouping lands at the end
  // Of its grandparent (the grouping's category, or the grouping above it).
  handleMoveOut = function handleMoveOut(
    context: ShowcaseMoveContext,
    node: DomainTypes.ShowcaseNode,
  ): void {
    const { current } = context.nodesRef,
      parentId = findParentId(current, node.id);
    if (parentId === undefined) {
      return;
    }
    {
      const target = groupingMoveOutTarget(current, parentId, node.id);
      if (target) {
        void shouldMoveNode(context, {
          parentId: target.destinationId,
          position: target.position,
          sourceId: node.id,
        });
      }
    }
  },
  createMoveNodeHandler = function createMoveNodeHandler(
    context: ShowcaseMoveContext,
  ): (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> {
    return async function doesHandleMoveNode(
      sourceId: number,
      parentId: number | undefined,
      position: number,
    ): Promise<boolean> {
      return shouldMoveNode(context, { parentId, position, sourceId });
    };
  },
  createShowcaseMoveActions = function createShowcaseMoveActions(
    context: ShowcaseMoveContext,
  ): ShowcaseMoveActions {
    return {
      handleMoveNode: createMoveNodeHandler(context),
      handleMoveOut: handleMoveOut.bind(undefined, context),
    };
  };
export default createShowcaseMoveActions;
