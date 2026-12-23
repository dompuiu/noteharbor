type DragPlacement = "into" | "after" | "before";

interface DragTarget {
  readonly placement: DragPlacement;
  readonly nodeId?: number;
  readonly parentId?: number;
  readonly childId?: number;
}

interface DragState {
  readonly sourceId: number;
  readonly springId?: number;
  readonly drawerId?: number;
  readonly drawerTarget?: DragTarget;
  readonly target?: DragTarget;
}

export default interface ShowcaseScreenDragTypes {
  readonly DragPlacement: DragPlacement;
  readonly DragState: DragState;
  readonly DragTarget: DragTarget;
}
