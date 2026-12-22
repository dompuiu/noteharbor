import type {
  CSSProperties,
  DragEvent as ReactDragEvent,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from "react";
import type DomainTypes from "./domain";

// The table view's shared shapes. They live here rather than beside the
// Component so the lib hooks can use them without importing a component back
// Into the lib, which would make the two folders depend on each other.

declare namespace TableViewTypes {
  type DropPlacement = "before" | "after";

  interface DragState {
    draggedNoteId: number | undefined;
    dropTarget: { noteId: number; placement: DropPlacement } | undefined;
  }

  interface ActionsMenuHandle {
    open: () => void;
  }

  interface RowHandlers {
    onActionsRef: (noteId: number, instance: ActionsMenuHandle | null) => void;
    onApplyTagFilter: (
      tagName: string,
      options?: { replace?: boolean },
    ) => void;
    onCopyNote: (note: DomainTypes.Note) => void;
    onDeleteNote: (noteId: number) => void;
    onEditNote: (noteId: number) => void;
    onInsertNoteAfter: (noteId: number) => void;
    onMoveNote: (noteId: number) => void;
    onOpenNote: (noteId: number) => void;
    onReorderNote: (noteId: number, direction: number) => void;
    onRowBlur: (
      note: DomainTypes.Note,
      event: ReactFocusEvent<HTMLElement>,
    ) => void;
    onRowClick: (
      note: DomainTypes.Note,
      event: ReactMouseEvent<HTMLElement>,
    ) => void;
    onRowElement: (noteId: number, element: HTMLElement | null) => void;
    onRowFocus: (note: DomainTypes.Note) => void;
    onRowKeyDown: (
      note: DomainTypes.Note,
      event: ReactKeyboardEvent<HTMLElement>,
    ) => void;
    onRowMouseDown: () => void;
    onRowMouseUp: () => void;
    onThumbElement: (noteId: number, element: HTMLElement | null) => void;
    onThumbEnter: (noteId: number) => void;
    onThumbLeave: (noteId: number) => void;
    onToggleSelection: (noteId: number) => void;
  }

  interface DragRowHandlers {
    onDragEnd: () => void;
    onDragStart: (
      note: DomainTypes.Note,
      event: ReactDragEvent<HTMLButtonElement>,
    ) => void;
    onRowDragLeave: (
      note: DomainTypes.Note,
      event: ReactDragEvent<HTMLTableRowElement>,
    ) => void;
    onRowDragOver: (
      note: DomainTypes.Note,
      event: ReactDragEvent<HTMLTableRowElement>,
    ) => void;
    onRowDrop: (
      note: DomainTypes.Note,
      event: ReactDragEvent<HTMLTableRowElement>,
    ) => void;
  }

  interface TagPlan {
    visibleTags: DomainTypes.Note["tags"];
    hiddenTags: DomainTypes.Note["tags"];
  }

  interface StickyCellAttributes {
    elementClass?: string;
    style?: CSSProperties & Record<string, string>;
  }

  interface NoteRowModel {
    cells: Map<string, StickyCellAttributes>;
    frontThumb: string | undefined;
    marks: Record<string, string[]>;
    tagPlan: TagPlan | undefined;
  }

  type ConditionsUpdater =
    | DomainTypes.FilterCondition[]
    | ((
        current: DomainTypes.FilterCondition[],
      ) => DomainTypes.FilterCondition[]);
}

export default TableViewTypes;
