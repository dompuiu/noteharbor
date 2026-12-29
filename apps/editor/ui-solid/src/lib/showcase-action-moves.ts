/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-action-moves module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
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
  readonly setActionError: Setter<string>;
  readonly setAnnouncement: Setter<string>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  /* jscpd:ignore-start */
  readonly toastHost: UiTypes.ToastHandle | undefined;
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
    /* jscpd:ignore-end */
    sourceIdSolid: number,
    parentIdSolid: number | undefined,
    positionSolid: number,
  ) => Promise<boolean>;
  readonly handleMoveOut: (nodeSolid: DomainTypes.ShowcaseNode) => void;
}

const {
    groupingMoveOutTarget: groupingMoveOutTargetSolid,
    moveAnnouncement: moveAnnouncementSolid,
    moveOrigin: moveOriginSolid,
    placementParentError: placementParentErrorSolid,
    placementSourceError: placementSourceErrorSolid,
    resolveMoveDestination: resolveMoveDestinationSolid,
  } = showcaseActionPlacementModule,
  { moveNode: moveNodeSolid } = apiModule,
  {
    findNodeById: findNodeByIdSolid,
    focusShowcaseControl: focusShowcaseControlSolid,
  } = showcaseScreenModule,
  { findParentId: findParentIdSolid, moveNodeTree: moveNodeTreeSolid } =
    showcaseTreeModule,
  // Client-side mirror of the move endpoint's placement rules. It keeps an
  // Impossible move from touching the canvas at all; the server stays the
  // Authority for anything this cannot see.
  placementErrorForSourceSolid = function placementErrorForSourceSolid(
    sourceSolid: DomainTypes.ShowcaseNode,
    requestSolid: MoveNodePosition,
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
  ): string {
    const sourceErrorSolid = placementSourceErrorSolid(
      sourceSolid,
      requestSolid.parentId,
    );
    if (sourceErrorSolid) {
      return sourceErrorSolid;
    }
    if (requestSolid.parentId !== undefined) {
      return placementParentErrorSolid(
        sourceSolid,
        requestSolid.parentId,
        nodesSolid,
      );
    }
    return "";
  },
  movePlacementErrorSolid = function movePlacementErrorSolid(
    contextSolid: ShowcaseMoveContext,
    requestSolid: MoveNodePosition,
  ): string {
    const sourceSolid = findNodeByIdSolid(
      contextSolid.nodesRef.current,
      requestSolid.sourceId,
    );
    if (!sourceSolid) {
      return "The card is no longer here.";
    }
    return placementErrorForSourceSolid(
      sourceSolid,
      requestSolid,
      contextSolid.nodesRef.current,
    );
  },
  doesRejectMoveSolid = function doesRejectMoveSolid(
    contextSolid: ShowcaseMoveContext,
    messageSolid: string,
  ): false {
    contextSolid.setActionError(messageSolid);
    contextSolid.setAnnouncement(`Move refused. ${messageSolid}`);
    contextSolid.toastHost?.show(messageSolid, "danger");
    return false;
  },
  applyOptimisticMoveSolid = function applyOptimisticMoveSolid(
    contextSolid: ShowcaseMoveContext,
    requestSolid: MoveNodePosition,
  ): void {
    contextSolid.setNodes((currentSolid) => {
      const nextSolid = moveNodeTreeSolid(currentSolid, {
        index: requestSolid.position,
        nodeId: requestSolid.sourceId,
        parentId: requestSolid.parentId,
      });
      return nextSolid;
    });
  },
  attemptFromRequestSolid = function attemptFromRequestSolid(
    requestSolid: StartMoveOptions,
    destinationSolid: DomainTypes.ShowcaseNode | undefined,
    originSolid: MoveOrigin,
  ): MoveAttempt {
    return {
      destination: destinationSolid,
      origin: originSolid,
      parentId: requestSolid.parentId,
      previous: requestSolid.previous,
      source: requestSolid.source,
      sourceId: requestSolid.sourceId,
    };
  },
  completeStartMoveSolid = function completeStartMoveSolid(
    contextSolid: ShowcaseMoveContext,
    requestSolid: StartMoveOptions,
  ): MoveAttempt | false {
    const placementErrorSolid = movePlacementErrorSolid(
      contextSolid,
      requestSolid,
    );
    if (placementErrorSolid) {
      return doesRejectMoveSolid(contextSolid, placementErrorSolid);
    }
    {
      const destinationSolid = resolveMoveDestinationSolid(
          requestSolid.previous,
          requestSolid.parentId,
        ),
        originSolid = moveOriginSolid(
          requestSolid.previous,
          requestSolid.sourceId,
        );

      applyOptimisticMoveSolid(contextSolid, requestSolid);
      return attemptFromRequestSolid(
        requestSolid,
        destinationSolid,
        originSolid,
      );
    }
  },
  startMoveSolid = function startMoveSolid(
    contextSolid: ShowcaseMoveContext,
    requestSolid: MoveNodePosition,
  ): MoveAttempt | false {
    const previousSolid = contextSolid.nodesRef.current,
      sourceSolid = findNodeByIdSolid(previousSolid, requestSolid.sourceId);
    if (!sourceSolid) {
      return false;
    }
    return completeStartMoveSolid(contextSolid, {
      ...requestSolid,
      previous: previousSolid,
      source: sourceSolid,
    });
  },
  focusMovedParentSolid = function focusMovedParentSolid(
    contextSolid: ShowcaseMoveContext,
    parentIdSolid: number | undefined,
  ): void {
    if (parentIdSolid !== undefined) {
      focusShowcaseControlSolid(
        contextSolid.sectionRef,
        `[data-showcase-node-id="${parentIdSolid}"]`,
      );
    }
  },
  doesReportMoveFailureSolid = function doesReportMoveFailureSolid(
    contextSolid: ShowcaseMoveContext,
    previousSolid: readonly DomainTypes.ShowcaseNode[],
    error: unknown,
  ): false {
    contextSolid.setNodes(previousSolid);
    contextSolid.reportActionError(error, "Could not move the item.");
    return false;
  },
  doesCompleteMoveSolid = function doesCompleteMoveSolid(
    contextSolid: ShowcaseMoveContext,
    optionsSolid: MoveCompletionOptions,
    undoSolid: () => void,
  ): boolean {
    contextSolid.setActionError("");
    if (optionsSolid.silent) {
      contextSolid.setAnnouncement("Move undone.");
      return true;
    }
    const messageSolid = moveAnnouncementSolid(
      optionsSolid.destination,
      optionsSolid.source,
    );

    contextSolid.setAnnouncement(messageSolid);
    contextSolid.toastHost?.show(messageSolid, "success", {
      label: "Undo",
      onClick: undoSolid,
    });
    focusMovedParentSolid(contextSolid, optionsSolid.parentId);
    return true;
  },
  performMoveUndoSolid = function performMoveUndoSolid(
    contextSolid: ShowcaseMoveContext,
    attemptSolid: MoveAttempt,
    doesPerformSolid: (
      contextSolid: ShowcaseMoveContext,
      requestSolid: MoveNodeOptions,
    ) => Promise<boolean>,
  ): () => void {
    return (): void => {
      void doesPerformSolid(contextSolid, {
        parentId: attemptSolid.origin.previousParentId,
        position: attemptSolid.origin.previousIndex,
        silent: true,
        sourceId: attemptSolid.sourceId,
      });
    };
  },
  doesPerformNodeMoveSolid = async function doesPerformNodeMoveSolid(
    contextSolid: ShowcaseMoveContext,
    requestSolid: MoveNodeOptions,
  ): Promise<boolean> {
    const attemptSolid = startMoveSolid(contextSolid, requestSolid);
    if (attemptSolid === false) {
      return false;
    }
    try {
      await moveNodeSolid(
        requestSolid.sourceId,
        requestSolid.parentId,
        requestSolid.position,
      );
    } catch (error) {
      return doesReportMoveFailureSolid(
        contextSolid,
        attemptSolid.previous,
        error,
      );
    }
    return doesCompleteMoveSolid(
      contextSolid,
      { ...attemptSolid, silent: requestSolid.silent ?? false },
      performMoveUndoSolid(
        contextSolid,
        attemptSolid,
        doesPerformNodeMoveSolid,
      ),
    );
  },
  shouldMoveNodeSolid = async function shouldMoveNodeSolid(
    contextSolid: ShowcaseMoveContext,
    requestSolid: MoveNodePosition,
  ): Promise<boolean> {
    return doesPerformNodeMoveSolid(contextSolid, requestSolid);
  },
  // The menu's one-level step out. A card inside a grouping lands at the end
  // Of its grandparent (the grouping's category, or the grouping above it).
  handleMoveOutSolid = function handleMoveOutSolid(
    contextSolid: ShowcaseMoveContext,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): void {
    const { current: currentSolid } = contextSolid.nodesRef,
      parentIdSolid = findParentIdSolid(currentSolid, nodeSolid.id);
    if (parentIdSolid === undefined) {
      return;
    }
    {
      const targetSolid = groupingMoveOutTargetSolid(
        currentSolid,
        parentIdSolid,
        nodeSolid.id,
      );
      if (targetSolid) {
        void shouldMoveNodeSolid(contextSolid, {
          parentId: targetSolid.destinationId,
          position: targetSolid.position,
          sourceId: nodeSolid.id,
        });
      }
    }
  },
  createMoveNodeHandlerSolid = function createMoveNodeHandlerSolid(
    contextSolid: ShowcaseMoveContext,
  ): (
    sourceIdSolid: number,
    parentIdSolid: number | undefined,
    positionSolid: number,
  ) => Promise<boolean> {
    return async function doesHandleMoveNodeSolid(
      sourceIdSolid: number,
      parentIdSolid: number | undefined,
      positionSolid: number,
    ): Promise<boolean> {
      return shouldMoveNodeSolid(contextSolid, {
        parentId: parentIdSolid,
        position: positionSolid,
        sourceId: sourceIdSolid,
      });
    };
  },
  createShowcaseMoveActionsSolid = function createShowcaseMoveActionsSolid(
    contextSolid: ShowcaseMoveContext,
  ): ShowcaseMoveActions {
    return {
      handleMoveNode: createMoveNodeHandlerSolid(contextSolid),
      handleMoveOut: handleMoveOutSolid.bind(undefined, contextSolid),
    };
  };
export default createShowcaseMoveActionsSolid;
