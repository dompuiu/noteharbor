import type {
  DragEvent as ReactDragEvent,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  TdHTMLAttributes,
} from "react";
import type { FilterCondition, Note } from "./domain";

// The table view's shared shapes. They live here rather than beside the
// Component so the lib hooks can use them without importing a component back
// Into the lib, which would make the two folders depend on each other.

export type DropPlacement = "before" | "after";

export interface DragState {
  draggedNoteId: number | undefined;
  dropTarget: { noteId: number; placement: DropPlacement } | undefined;
}

export interface ActionsMenuHandle {
  open: () => void;
}

export interface RowHandlers {
  onActionsRef: (noteId: number, instance: ActionsMenuHandle | null) => void;
  onApplyTagFilter: (tagName: string, options?: { replace?: boolean }) => void;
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

export interface DragRowHandlers {
  onDragEnd: () => void;
  onDragStart: (note: Note, event: ReactDragEvent<HTMLButtonElement>) => void;
  onRowDragLeave: (
    note: Note,
    event: ReactDragEvent<HTMLTableRowElement>,
  ) => void;
  onRowDragOver: (
    note: Note,
    event: ReactDragEvent<HTMLTableRowElement>,
  ) => void;
  onRowDrop: (note: Note, event: ReactDragEvent<HTMLTableRowElement>) => void;
}

interface TagPlan {
  visibleTags: Note["tags"];
  hiddenTags: Note["tags"];
}

export interface NoteRowModel {
  cells: Map<string, TdHTMLAttributes<HTMLTableCellElement>>;
  frontThumb: string | undefined;
  marks: Record<string, string[]>;
  tagPlan: TagPlan | undefined;
}

export type ConditionsUpdater =
  | FilterCondition[]
  | ((current: FilterCondition[]) => FilterCondition[]);
