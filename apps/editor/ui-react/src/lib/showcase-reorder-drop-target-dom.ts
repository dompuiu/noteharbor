import type { SetStateAction } from "react";

interface ReorderDropTarget {
  readonly nodeId: number;
  readonly placement: "before" | "after" | "into";
}

const DROP_TARGET_CLASSES = [
    "showcase-reorder-cell--drop-before",
    "showcase-reorder-cell--drop-after",
    "showcase-reorder-cell--drop-into",
  ] as const,
  dropTargetClassName = function dropTargetClassName(
    placement: ReorderDropTarget["placement"],
  ): string {
    return `showcase-reorder-cell--drop-${placement}`;
  },
  findReorderCell = function findReorderCell(
    nodeId: number,
  ): Element | undefined {
    return (
      document.querySelector(
        `[data-reorder-node-id="${CSS.escape(String(nodeId))}"]`,
      ) ?? undefined
    );
  },
  clearDropTargetClass = function clearDropTargetClass(
    target: ReorderDropTarget | undefined,
  ): void {
    if (target !== undefined) {
      findReorderCell(target.nodeId)?.classList.remove(...DROP_TARGET_CLASSES);
    }
  },
  applyDropTargetClass = function applyDropTargetClass(
    target: ReorderDropTarget | undefined,
  ): void {
    if (target !== undefined) {
      findReorderCell(target.nodeId)?.classList.add(
        dropTargetClassName(target.placement),
      );
    }
  },
  syncDropTargetDom = function syncDropTargetDom(
    current: ReorderDropTarget | undefined,
    next: ReorderDropTarget | undefined,
  ): void {
    if (
      current?.nodeId === next?.nodeId &&
      current?.placement === next?.placement
    ) {
      return;
    }
    clearDropTargetClass(current);
    applyDropTargetClass(next);
  },
  resolveDropTarget = function resolveDropTarget(
    value: SetStateAction<ReorderDropTarget | undefined>,
    current: ReorderDropTarget | undefined,
  ): ReorderDropTarget | undefined {
    if (typeof value === "function") {
      return value(current);
    }
    return value;
  },
  showcaseReorderDropTargetDomModule = {
    resolveDropTarget,
    syncDropTargetDom,
  };

export default showcaseReorderDropTargetDomModule;
