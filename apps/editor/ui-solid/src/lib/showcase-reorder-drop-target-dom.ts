interface ReorderDropTarget {
  readonly nodeId: number;
  readonly placement: "before" | "after" | "into";
}

const DROP_TARGET_CLASSESSolid = [
    "showcase-reorder-cell--drop-before",
    "showcase-reorder-cell--drop-after",
    "showcase-reorder-cell--drop-into",
  ] as const,
  dropTargetClassNameSolid = function dropTargetClassNameSolid(
    placementSolid: ReorderDropTarget["placement"],
  ): string {
    return `showcase-reorder-cell--drop-${placementSolid}`;
  },
  findReorderCellSolid = function findReorderCellSolid(
    nodeIdSolid: number,
  ): Element | undefined {
    return (
      document.querySelector(
        `[data-reorder-node-id="${CSS.escape(String(nodeIdSolid))}"]`,
      ) ?? undefined
    );
  },
  clearDropTargetClassSolid = function clearDropTargetClassSolid(
    targetSolid: ReorderDropTarget | undefined,
  ): void {
    if (targetSolid !== undefined) {
      findReorderCellSolid(targetSolid.nodeId)?.classList.remove(
        ...DROP_TARGET_CLASSESSolid,
      );
    }
  },
  applyDropTargetClassSolid = function applyDropTargetClassSolid(
    targetSolid: ReorderDropTarget | undefined,
  ): void {
    if (targetSolid !== undefined) {
      findReorderCellSolid(targetSolid.nodeId)?.classList.add(
        dropTargetClassNameSolid(targetSolid.placement),
      );
    }
  },
  syncDropTargetDomSolid = function syncDropTargetDomSolid(
    currentSolid: ReorderDropTarget | undefined,
    nextSolid: ReorderDropTarget | undefined,
  ): void {
    if (
      currentSolid?.nodeId === nextSolid?.nodeId &&
      currentSolid?.placement === nextSolid?.placement
    ) {
      return;
    }
    clearDropTargetClassSolid(currentSolid);
    applyDropTargetClassSolid(nextSolid);
  },
  resolveDropTargetSolid = function resolveDropTargetSolid(
    valueSolid:
      | ReorderDropTarget
      | undefined
      | ((
          currentSolid: ReorderDropTarget | undefined,
        ) => ReorderDropTarget | undefined),
    currentSolid: ReorderDropTarget | undefined,
  ): ReorderDropTarget | undefined {
    if (typeof valueSolid === "function") {
      return valueSolid(currentSolid);
    }
    return valueSolid;
  },
  showcaseReorderDropTargetDomModuleSolid = {
    resolveDropTarget: resolveDropTargetSolid,
    syncDropTargetDom: syncDropTargetDomSolid,
  };

export default showcaseReorderDropTargetDomModuleSolid;
