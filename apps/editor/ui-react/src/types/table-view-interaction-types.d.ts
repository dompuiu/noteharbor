import type { CSSProperties } from "react";
import type DomainTypes from "./domain";

// Shared table view interaction contracts: column panning, drag state, row
// Handlers, and row models used across the table view lib modules.
declare global {
  namespace TableViewTypes {
    interface ColumnPanScrollHandlers {
      readonly onClickCapture: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onLostPointerCapture: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onMouseDown: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerCancel: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerDown: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerMove: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerUp: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
    }

    interface ColumnPan {
      readonly columnPanAvailable: boolean;
      readonly handleColumnPanClickCapture: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanMouseDown: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerDown: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerEnd: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerMove: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly panColumnsBy: (delta: number) => boolean;
      readonly panColumnsToEdge: (isForward: boolean) => boolean;
      readonly resetColumnScroll: () => void;
      readonly scrollHandlers: ColumnPanScrollHandlers;
      readonly syncColumnScroll: (
        scroller: LockedHTMLDivElement | undefined,
      ) => boolean;
    }

    interface DragState {
      readonly draggedNoteId: number | undefined;
      readonly dropTarget:
        | { readonly noteId: number; readonly placement: DropPlacement }
        | undefined;
    }

    interface ActionsMenuHandle {
      readonly open: () => void;
    }

    interface RowHandlers {
      readonly onActionsRef: (
        noteId: number,
        instance: ActionsMenuHandle | null,
      ) => void;
      readonly onApplyTagFilter: (
        tagName: string,
        options?: { readonly replace?: boolean },
      ) => void;
      readonly onCopyNote: (note: DomainTypes.Note) => void;
      readonly onDeleteNote: (noteId: number) => void;
      readonly onEditNote: (noteId: number) => void;
      readonly onInsertNoteAfter: (noteId: number) => void;
      readonly onMoveNote: (noteId: number) => void;
      readonly onOpenNote: (noteId: number) => void;
      readonly onReorderNote: (noteId: number, direction: number) => void;
      readonly onRowBlur: (
        note: DomainTypes.Note,
        event: LockedReactFocusEvent<LockedHTMLElement>,
      ) => void;
      readonly onRowClick: (
        note: DomainTypes.Note,
        event: LockedReactMouseEvent<LockedHTMLElement>,
      ) => void;
      readonly onRowElement: (
        noteId: number,
        element: LockedHTMLElement | null,
      ) => void;
      readonly onRowFocus: (note: DomainTypes.Note) => void;
      readonly onRowKeyDown: (
        note: DomainTypes.Note,
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ) => void;
      readonly onRowMouseDown: () => void;
      readonly onRowMouseUp: () => void;
      readonly onThumbElement: (
        noteId: number,
        element: LockedHTMLElement | null,
      ) => void;
      readonly onThumbEnter: (noteId: number) => void;
      readonly onThumbLeave: (noteId: number) => void;
      readonly onToggleSelection: (noteId: number) => void;
    }

    interface DragRowHandlers {
      readonly onDragEnd: () => void;
      readonly onDragStart: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLButtonElement>,
      ) => void;
      readonly onRowDragLeave: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly onRowDragOver: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly onRowDrop: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
    }

    interface TagPlan {
      readonly visibleTags: DomainTypes.Note["tags"];
      readonly hiddenTags: DomainTypes.Note["tags"];
    }

    interface StickyCellAttributes {
      readonly elementClass?: string;
      readonly style?: CSSProperties & Readonly<Record<string, string>>;
    }

    interface NoteRowModel {
      readonly cells: Readonly<Map<string, StickyCellAttributes>>;
      readonly frontThumb: string | undefined;
      readonly marks: Readonly<Record<string, readonly string[]>>;
      readonly tagPlan: TagPlan | undefined;
    }

    type ConditionsUpdater =
      | readonly DomainTypes.FilterCondition[]
      | ((
          current: readonly DomainTypes.FilterCondition[],
        ) => readonly DomainTypes.FilterCondition[]);
  }
}
