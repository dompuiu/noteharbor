import type DomainTypes from "./domain";

// Shared table view interaction contracts: column panning, drag state, row
// Handlers, and row models used across the table view lib modules.
declare global {
  namespace TableViewTypes {
    interface ColumnPanScrollHandlers {
      readonly onClickCapture: (
        event: LockedDOMMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onLostPointerCapture: (
        event?: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onMouseDown: (
        event: LockedDOMMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerCancel: (
        event?: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerDown: (
        event: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerMove: (
        event: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerUp: (
        event?: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
    }

    interface ColumnPan {
      readonly columnPanAvailable: () => boolean;
      readonly handleColumnPanClickCapture: (
        event: LockedDOMMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanMouseDown: (
        event: LockedDOMMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerDown: (
        event: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerEnd: (
        event?: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly panColumnsBy: (delta: number) => boolean;
      readonly syncColumnScroll: (
        scroller: LockedHTMLDivElement | undefined,
      ) => boolean;
      readonly handleColumnPanPointerMove: (
        event: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly panColumnsToEdge: (isForward: boolean) => boolean;
      readonly resetColumnScroll: () => void;
      readonly scrollHandlers: ColumnPanScrollHandlers;
    }

    interface DragState {
      readonly dropTarget:
        | { readonly noteId: number; readonly placement: DropPlacement }
        | undefined;
      readonly draggedNoteId: number | undefined;
    }

    interface ActionsMenuHandle {
      readonly open: () => void;
    }

    interface RowHandlers {
      readonly onToggleSelection: (noteId: number) => void;
      readonly onThumbLeave: (noteId: number) => void;
      readonly onThumbEnter: (noteId: number) => void;
      readonly onThumbElement: (
        noteId: number,
        element: LockedHTMLElement | null,
      ) => void;
      readonly onThumbElementRelease: (
        noteId: number,
        element: LockedHTMLElement,
      ) => void;
      readonly onRowMouseUp: () => void;
      readonly onRowMouseDown: () => void;
      readonly onRowKeyDown: (
        note: DomainTypes.Note,
        event: LockedDOMKeyboardEvent,
      ) => void;
      readonly onRowFocus: (note: DomainTypes.Note) => void;
      readonly onRowElement: (
        noteId: number,
        element: LockedHTMLElement | null,
      ) => void;
      readonly onRowElementRelease: (
        noteId: number,
        element: LockedHTMLElement,
      ) => void;
      readonly onRowClick: (
        note: DomainTypes.Note,
        event: LockedDOMMouseEvent,
      ) => void;
      readonly onRowBlur: (
        note: DomainTypes.Note,
        event: LockedDOMFocusEvent,
      ) => void;
      readonly onReorderNote: (noteId: number, direction: number) => void;
      readonly onOpenNote: (noteId: number) => void;
      readonly onMoveNote: (noteId: number) => void;
      readonly onInsertNoteAfter: (noteId: number) => void;
      readonly onEditNote: (noteId: number) => void;
      readonly onDeleteNote: (noteId: number) => void;
      readonly onCopyNote: (note: DomainTypes.Note) => void;
      readonly onApplyTagFilter: (
        tagName: string,
        options?: { readonly replace?: boolean },
      ) => void;
      readonly onActionsRef: (
        noteId: number,
        instance: ActionsMenuHandle | null,
      ) => void;
    }

    interface DragRowHandlers {
      readonly onDragEnd: () => void;
      readonly onDragStart: (
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLButtonElement>,
      ) => void;
      readonly onRowDragLeave: (
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly onRowDragOver: (
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly onRowDrop: (
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
      ) => void;
    }

    interface TagPlan {
      readonly visibleTags: DomainTypes.Note["tags"];
      readonly hiddenTags: DomainTypes.Note["tags"];
    }

    interface StickyCellAttributes {
      readonly elementClass?: string;
      readonly style?: Readonly<Record<string, string | number>>;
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
