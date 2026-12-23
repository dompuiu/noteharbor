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

interface MoveNodeOptions {
  readonly parentId: number | undefined;
  readonly position: number;
  readonly silent?: boolean;
  readonly sourceId: number;
}

const createShowcaseMoveActions = function createShowcaseMoveActions(
  context: ShowcaseMoveContext,
): {
  handleMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean>;
  handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
} {
  const {
      nodesRef,
      reportActionError,
      sectionRef,
      setActionError,
      setAnnouncement,
      setNodes,
      toastHost,
    } = context,
    {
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
    movePlacementError = function movePlacementError(
      sourceId: number,
      parentId: number | undefined,
    ): string {
      const source = findNodeById(nodesRef.current, sourceId);

      if (!source) {
        return "The card is no longer here.";
      }

      {
        const sourceError = placementSourceError(source, parentId);

        if (sourceError) {
          return sourceError;
        }

        if (parentId !== undefined) {
          return placementParentError(source, parentId, nodesRef.current);
        }

        return "";
      }
    },
    doesRejectMove = function doesRejectMove(message: string): false {
      setActionError(message);
      setAnnouncement(`Move refused. ${message}`);
      toastHost?.current?.show(message, "danger");
      return false;
    },
    applyOptimisticMove = function applyOptimisticMove(
      sourceId: number,
      parentId: number | undefined,
      position: number,
    ): void {
      setNodes((current) => {
        const returnValue = moveNodeTree(current, {
          index: position,
          nodeId: sourceId,
          parentId,
        });
        return returnValue;
      });
    },
    completeStartMove = function completeStartMove({
      parentId,
      position,
      previous,
      source,
      sourceId,
    }: {
      readonly parentId: number | undefined;
      readonly position: number;
      readonly previous: readonly DomainTypes.ShowcaseNode[];
      readonly source: DomainTypes.ShowcaseNode;
      readonly sourceId: number;
    }): MoveAttempt | false {
      const placementError = movePlacementError(sourceId, parentId);

      if (placementError) {
        return doesRejectMove(placementError);
      }

      {
        const destination = resolveMoveDestination(previous, parentId),
          origin = moveOrigin(previous, sourceId);

        applyOptimisticMove(sourceId, parentId, position);

        return { destination, origin, parentId, previous, source, sourceId };
      }
    },
    startMove = function startMove(
      sourceId: number,
      parentId: number | undefined,
      position: number,
    ): MoveAttempt | false {
      const previous = nodesRef.current,
        source = findNodeById(previous, sourceId);

      if (!source) {
        return false;
      }

      return completeStartMove({
        parentId,
        position,
        previous,
        source,
        sourceId,
      });
    },
    focusMovedParent = function focusMovedParent(
      parentId: number | undefined,
    ): void {
      if (parentId !== undefined) {
        focusShowcaseControl(
          sectionRef,
          `[data-showcase-node-id="${parentId}"]`,
        );
      }
    },
    doesReportMoveFailure = function doesReportMoveFailure(
      previous: readonly DomainTypes.ShowcaseNode[],
      error: unknown,
    ): false {
      setNodes(previous);
      reportActionError(error, "Could not move the item.");
      return false;
    },
    doesCompleteMove = function doesCompleteMove(
      options: MoveCompletionOptions,
      undo: () => void,
    ): boolean {
      setActionError("");

      if (options.silent) {
        setAnnouncement("Move undone.");
        return true;
      }

      const message = moveAnnouncement(options.destination, options.source);

      setAnnouncement(message);
      toastHost?.current?.show(message, "success", {
        label: "Undo",
        onClick: undo,
      });
      focusMovedParent(options.parentId);

      return true;
    },
    shouldPerformNodeMove = async function shouldPerformNodeMove({
      parentId,
      position,
      silent = false,
      sourceId,
    }: MoveNodeOptions): Promise<boolean> {
      const attempt = startMove(sourceId, parentId, position);

      if (attempt === false) {
        return false;
      }

      try {
        await moveNode(sourceId, parentId, position);
        return doesCompleteMove({ ...attempt, silent }, () => {
          void shouldPerformNodeMove({
            parentId: attempt.origin.previousParentId,
            position: attempt.origin.previousIndex,
            silent: true,
            sourceId: attempt.sourceId,
          });
        });
      } catch (error) {
        return doesReportMoveFailure(attempt.previous, error);
      }
    },
    shouldMoveNode = async function shouldMoveNode(
      sourceId: number,
      parentId: number | undefined,
      position: number,
    ): Promise<boolean> {
      return shouldPerformNodeMove({ parentId, position, sourceId });
    },
    // The menu's one-level step out. A card inside a grouping lands at the end
    // Of its grandparent (the grouping's category, or the grouping above it);
    // Categories and cards already on a level have nothing to step out of, so
    // Their menu never offers it.
    handleMoveOut = function handleMoveOut(
      node: DomainTypes.ShowcaseNode,
    ): void {
      const { current } = nodesRef,
        parentId: number | undefined = findParentId(current, node.id);

      if (parentId === undefined) {
        return;
      }

      {
        const target = groupingMoveOutTarget(current, parentId, node.id);

        if (!target) {
          return;
        }

        void shouldMoveNode(node.id, target.destinationId, target.position);
      }
    };

  return { handleMoveNode: shouldMoveNode, handleMoveOut };
};

export default createShowcaseMoveActions;
