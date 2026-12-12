import { useMemo, useRef, useState } from "react";
import type {
  DragEvent as ReactDragEvent,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  RefObject,
  TdHTMLAttributes,
} from "react";
import type { Note, TableColumn } from "../types/domain";
import { NoteRow } from "./NoteRow";

type DropPlacement = "before" | "after";

interface ActionsMenuHandle {
  open: () => void;
}

interface RowHandlers {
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

interface DragRowHandlers {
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

interface DragState {
  draggedNoteId: number | null;
  dropTarget: { noteId: number; placement: DropPlacement } | null;
}

interface TagPlan {
  visibleTags: Note["tags"];
  hiddenTags: Note["tags"];
}

interface NoteRowModel {
  cells: Map<string, TdHTMLAttributes<HTMLTableCellElement>>;
  frontThumb: string | null;
  marks: Record<string, string[]>;
  tagPlan: TagPlan | null;
}

interface TableRowsProps {
  activeNoteId: number | null;
  canMove: boolean;
  canReorder: boolean;
  columns: TableColumn[];
  dragStateRef: RefObject<DragState>;
  emptyContent: ReactNode;
  findCurrentNoteId: number | null;
  findMarksByNoteId: {
    get: (noteId: number) => Record<string, string[]> | undefined;
  };
  handlers: RowHandlers;
  notes: Note[];
  onReorder: (
    draggedNoteId: number | null,
    targetNoteId: number,
    placement: DropPlacement,
  ) => void | Promise<void>;
  reorderRail: boolean;
  rowElementFor: (noteId: number) => HTMLTableRowElement | null;
  rowModelsByNoteId: { get: (noteId: number) => NoteRowModel | undefined };
  selectedIdSet: { has: (noteId: number) => boolean };
  showGutter: boolean;
  topSpacerHeight: number;
  bottomSpacerHeight: number;
  totalColumnCount: number;
  virtualRows: { index: number }[];
}

// The note rows, together with the drag-and-drop feedback that only ever
// concerns a row or two.
//
// Reorder feedback is row state: lifting a note and moving it over another row
// repaints those rows, not the table body. Keeping it here, below the header,
// the column widths and the virtualizer, is what stops a drag from rebuilding
// the whole table on every dragover. This component is the only writer of that
// state; the ref the screen hands down is a synchronous mirror of it, because
// the shell's edge auto-scroll has to know a drag is running without the table
// re-rendering. The shell listener stays on the shell: it is the only place
// that sees a drag over the sticky header, which is exactly where a drag pauses
// to scroll up.
export function TableRows({
  activeNoteId,
  canMove,
  canReorder,
  columns,
  dragStateRef,
  emptyContent,
  findCurrentNoteId,
  findMarksByNoteId,
  handlers,
  notes,
  onReorder,
  reorderRail,
  rowElementFor,
  rowModelsByNoteId,
  selectedIdSet,
  showGutter,
  topSpacerHeight,
  bottomSpacerHeight,
  totalColumnCount,
  virtualRows,
}: TableRowsProps) {
  const [drag, setDrag] = useState<DragState>(() => dragStateRef.current);
  const dragPreviewRef = useRef<HTMLTableElement | null>(null);

  // The drag handlers have to keep their identity for the row memo boundary to
  // hold, so they read the latest props and drag state through refs instead of
  // closing over them.
  const latestPropsRef = useRef({
    canReorder,
    onReorder,
    rowElementFor,
  });
  latestPropsRef.current = { canReorder, onReorder, rowElementFor };

  const dragHandlers = useMemo(() => {
    function clearDragPreview() {
      if (dragPreviewRef.current) {
        dragPreviewRef.current.remove();
        dragPreviewRef.current = null;
      }
    }

    function setDragState(next: DragState) {
      dragStateRef.current = next;
      setDrag(next);
    }

    function clearDrag() {
      clearDragPreview();
      setDragState({ draggedNoteId: null, dropTarget: null });
    }

    function moveDropTarget(
      noteId: number,
      event: ReactDragEvent<HTMLTableRowElement>,
    ) {
      const row = latestPropsRef.current.rowElementFor(noteId);

      if (!row) {
        return;
      }

      const bounds = row.getBoundingClientRect();
      const placement =
        event.clientY < bounds.top + bounds.height / 2 ? "before" : "after";
      const current = dragStateRef.current.dropTarget;

      if (current?.noteId === noteId && current?.placement === placement) {
        return;
      }

      setDragState({
        draggedNoteId: dragStateRef.current.draggedNoteId,
        dropTarget: { noteId, placement },
      });
    }

    function onDragStart(
      note: Note,
      event: ReactDragEvent<HTMLButtonElement>,
    ) {
      const row = latestPropsRef.current.rowElementFor(note.id);

      clearDragPreview();
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(note.id));

      if (row) {
        // A cloned <tr> only lays out inside a table, and its <colgroup>
        // carries the column widths the real row was painted with. Wrap both
        // so the drag image keeps the row's geometry.
        const preview = document.createElement("table");
        const sourceColumns = row.closest("table")?.querySelector("colgroup");

        preview.classList.add("table-drag-preview");
        preview.setAttribute("aria-hidden", "true");
        preview.style.width = `${row.getBoundingClientRect().width}px`;

        if (sourceColumns) {
          preview.appendChild(sourceColumns.cloneNode(true));
        }

        preview.createTBody().appendChild(row.cloneNode(true));
        document.body.appendChild(preview);
        dragPreviewRef.current = preview;
        event.dataTransfer.setDragImage(preview, 24, 24);
      }

      setDragState({
        draggedNoteId: note.id,
        dropTarget: { noteId: note.id, placement: "before" },
      });
    }

    function onRowDragOver(
      note: Note,
      event: ReactDragEvent<HTMLTableRowElement>,
    ) {
      if (
        !latestPropsRef.current.canReorder ||
        dragStateRef.current.draggedNoteId === null
      ) {
        return;
      }

      event.preventDefault();
      moveDropTarget(note.id, event);
    }

    function onRowDragLeave(
      note: Note,
      event: ReactDragEvent<HTMLTableRowElement>,
    ) {
      // The drop placeholder is a sibling row inserted into this same tbody, so
      // moving the pointer onto it (or onto a neighbouring row) must not clear
      // the target. Clearing it would unmount the placeholder, drop the pointer
      // back on this row, and re-insert the placeholder — a loop that makes the
      // rows flicker. Only a move that leaves the body entirely clears it.
      const body = event.currentTarget.closest("tbody");

      if (
        event.relatedTarget instanceof Node &&
        body?.contains(event.relatedTarget)
      ) {
        return;
      }

      if (dragStateRef.current.dropTarget?.noteId !== note.id) {
        return;
      }

      setDragState({
        draggedNoteId: dragStateRef.current.draggedNoteId,
        dropTarget: null,
      });
    }

    function reorderOver(
      targetNoteId: number,
      placement: DropPlacement,
    ) {
      const draggedNoteId = dragStateRef.current.draggedNoteId;

      clearDrag();
      void latestPropsRef.current.onReorder(
        draggedNoteId,
        targetNoteId,
        placement,
      );
    }

    function onRowDrop(
      note: Note,
      event: ReactDragEvent<HTMLTableRowElement>,
    ) {
      event.preventDefault();
      const { dropTarget } = dragStateRef.current;
      const nextPlacement =
        dropTarget?.noteId === note.id
          ? dropTarget.placement
          : event.clientY <
              event.currentTarget.getBoundingClientRect().top +
                event.currentTarget.getBoundingClientRect().height / 2
            ? "before"
            : "after";

      reorderOver(note.id, nextPlacement);
    }

    function onBodyDragOver(
      event: ReactDragEvent<HTMLTableSectionElement>,
    ) {
      if (
        !latestPropsRef.current.canReorder ||
        dragStateRef.current.draggedNoteId === null
      ) {
        return;
      }

      event.preventDefault();
    }

    function onBodyDrop(event: ReactDragEvent<HTMLTableSectionElement>) {
      const { draggedNoteId, dropTarget } = dragStateRef.current;

      // A row or the placeholder already handled this drop.
      if (
        event.defaultPrevented ||
        !latestPropsRef.current.canReorder ||
        draggedNoteId === null ||
        !dropTarget
      ) {
        return;
      }

      event.preventDefault();
      reorderOver(dropTarget.noteId, dropTarget.placement);
    }

    function onDragEnd() {
      clearDrag();
    }

    return {
      body: { onDragOver: onBodyDragOver, onDrop: onBodyDrop },
      row: {
        onDragEnd,
        onDragStart,
        onRowDragLeave,
        onRowDragOver,
        onRowDrop,
      },
    };
  }, [dragStateRef]);

  // Spreading the stable screen handlers keeps the object the rows receive
  // identical between commits that change nothing about the rows.
  const rowHandlers = useMemo<RowHandlers & DragRowHandlers>(
    () => ({ ...handlers, ...dragHandlers.row }),
    [dragHandlers, handlers],
  );

  return (
    <tbody {...dragHandlers.body}>
      {topSpacerHeight ? (
        <tr aria-hidden="true" className="table-spacer-row">
          <td colSpan={totalColumnCount} style={{ height: topSpacerHeight }} />
        </tr>
      ) : null}
      {emptyContent}
      {virtualRows.map((virtualRow) => {
        const note = notes[virtualRow.index];
        const model = rowModelsByNoteId.get(note.id);

        if (!model) {
          throw new Error(`Missing row model for note ${note.id}`);
        }

        const dropPlacement =
          drag.dropTarget && drag.dropTarget.noteId === note.id
            ? drag.dropTarget.placement
            : null;

        return (
          <NoteRow
            canMove={canMove}
            canMoveDown={virtualRow.index < notes.length - 1}
            canMoveUp={virtualRow.index > 0}
            canReorder={canReorder}
            columns={columns}
            dropPlacement={dropPlacement}
            findMarks={findMarksByNoteId.get(note.id) ?? null}
            handlers={rowHandlers}
            index={virtualRow.index}
            isActive={activeNoteId === note.id}
            isDragging={drag.draggedNoteId === note.id}
            isFindCurrent={findCurrentNoteId === note.id}
            isSelected={selectedIdSet.has(note.id)}
            key={note.id}
            model={model}
            note={note}
            reorderRail={reorderRail}
            showGutter={showGutter}
            totalColumnCount={totalColumnCount}
          />
        );
      })}
      {bottomSpacerHeight ? (
        <tr aria-hidden="true" className="table-spacer-row">
          <td
            colSpan={totalColumnCount}
            style={{ height: bottomSpacerHeight }}
          />
        </tr>
      ) : null}
    </tbody>
  );
}
