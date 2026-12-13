import type {
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from "react";
import type { FilterCondition, Note } from "./domain";

// The table view's shared shapes. They live here rather than beside the
// component so the lib hooks can use them without importing a component back
// into the lib, which would make the two folders depend on each other.

export type DropPlacement = "before" | "after";

export interface DragState {
  draggedNoteId: number | null;
  dropTarget: { noteId: number; placement: DropPlacement } | null;
}

export interface ActionsMenuHandle {
  open: () => void;
}

export interface RowHandlers {
  onActionsRef: (noteId: number, instance: ActionsMenuHandle | null) => void;
  onApplyTagFilter: (
    tagName: string,
    options?: { replace?: boolean },
  ) => void;
  onCopyNote: (note: Note) => void;
  onDeleteNote: (noteId: number) => void;
  onEditNote: (noteId: number) => void;
  onInsertNoteAfter: (noteId: number) => void;
  onMoveNote: (noteId: number) => void;
  onOpenNote: (noteId: number) => void;
  onReorderNote: (noteId: number, direction: number) => void;
  onRowBlur: (note: Note, event: ReactFocusEvent<HTMLElement>) => void;
  onRowClick: (note: Note, event: ReactMouseEvent<HTMLElement>) => void;
  onRowElement: (noteId: number, element: HTMLElement | null) => void;
  onRowFocus: (note: Note) => void;
  onRowKeyDown: (note: Note, event: ReactKeyboardEvent<HTMLElement>) => void;
  onRowMouseDown: () => void;
  onRowMouseUp: () => void;
  onThumbElement: (noteId: number, element: HTMLElement | null) => void;
  onThumbEnter: (noteId: number) => void;
  onThumbLeave: (noteId: number) => void;
  onToggleSelection: (noteId: number) => void;
}

export type ConditionsUpdater =
  | FilterCondition[]
  | ((current: FilterCondition[]) => FilterCondition[]);
