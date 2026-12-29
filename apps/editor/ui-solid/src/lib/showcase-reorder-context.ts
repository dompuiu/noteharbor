/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-reorder-context module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { Setter } from "solid-js";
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
  readonly setDraggedId: Setter<number | undefined>;
  /* jscpd:ignore-end */
  readonly setDrawerId: Setter<number | undefined>;
  readonly setDrawerTarget: Setter<ReorderDrawerTarget | undefined>;
  readonly setDropTarget: Setter<ReorderDropTarget | undefined>;
  readonly springId: number | undefined;
  readonly startSpring: (nodeId: number) => void;
}
