import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

type ReorderPlacement = "before" | "after" | "into";

interface ReorderDropTarget {
  readonly nodeId: number;
  readonly placement: ReorderPlacement;
}

interface ReorderDrawerTarget {
  readonly childId: number | undefined;
  readonly parentId: number | undefined;
  readonly placement: ReorderPlacement;
}

export default interface ShowcaseReorderContext {
  readonly clear: () => void;
  readonly clearDropTarget: () => void;
  readonly clearSpring: () => void;
  readonly clearSpringForNode: (nodeId: number) => void;
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly getLatestNodes: () => readonly DomainTypes.ShowcaseNode[];
  readonly onMove?: (sourceId: number, parentId: number, index: number) => void;
  readonly onReorder?: (orderedIds: readonly number[]) => void;
  readonly setDraggedId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDrawerId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDrawerTarget: Dispatch<
    SetStateAction<ReorderDrawerTarget | undefined>
  >;
  readonly setDropTarget: Dispatch<
    SetStateAction<ReorderDropTarget | undefined>
  >;
  readonly springId: number | undefined;
  readonly startSpring: (nodeId: number) => void;
}
