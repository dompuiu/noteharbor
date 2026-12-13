import { Fragment, memo, useCallback, useMemo, useState } from "react";
import type {
  DragEvent as ReactDragEvent,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  TdHTMLAttributes,
} from "react";
import type { Note, TableColumn } from "../types/domain";
import { TagsCell } from "./TagsCell";
import { ActionsMenu } from "./ActionsMenu";
import { highlightTerms } from "../lib/tableCells";
import { gradeTier, noteField } from "../lib/tableColumns";
import { noteRowLabel } from "../lib/noteRowModel";
import { textValue } from "../lib/text";

// One note row. The memo boundary lives here: props are plain values plus one
// stable `handlers` object, so moving the cursor, ticking a checkbox or
// hovering a thumbnail re-renders only the rows whose props changed.
//
// The contract, and what must stay true of it:
//
// - `note`: the server object itself. Its identity is stable until a refetch,
//   so a parent commit cannot make a row render by rebuilding a copy of it.
// - `index`: the note's position in the filtered list. Zebra parity reads it,
//   and it only changes when the list does.
// - `isSelected`, `isActive`, `isDragging`, `isFindCurrent`, `dropPlacement`:
//   the row-level facts the table owns. `isFindCurrent` marks the note the
//   transient find bar is on.
// - `findMarks`: the terms the find query matched in this row, or null. It is
//   kept outside `model` so a find keystroke only reaches the rows whose marks
//   changed; the row merges it with the filter marks before painting cells.
// - `model`: everything derived from the note and the table geometry — filter
//   marks, each cell's class and pinned offset, the thumbnail, the tags plan.
//   It is bundled because all of it is rebuilt together when the note, the
//   columns or the filter change, and a row must never recompute any of it.
// - `columns`, `showGutter`, `totalColumnCount`, `canReorder`: the table's
//   structure at this commit. `canMove` hides the menu's Move to… when the
//   workspace has one collection.
// - `reorderRail`: whether this view paints the reorder rail at all. It stays
//   true while an order save is in flight, so the rail never blanks mid-save;
//   `canReorder` is what gates the drop, not the paint.
// - `canMoveUp`, `canMoveDown`: the menu's Move up / Move down state. The menu
//   moves this row alone; a selection is moved from the bulk bar.
// - `handlers`: one object with a stable identity; every member reads live
//   state through a ref instead of closing over it.
//
// Nothing here may become a fresh object, array or function per parent render:
// a new `columns` array or an inline handler re-renders every row, which is the
// cost this boundary exists to avoid.
type DropPlacement = "before" | "after";

interface ActionsMenuHandle {
  open: () => void;
}

interface RowHandlers {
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

interface TagPlan {
  visibleTags: Note["tags"];
  hiddenTags: Note["tags"];
}

interface ActionsMenuItem {
  key: string;
  icon: string;
  label: string;
  onSelect?: () => void;
  href?: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  separated?: boolean;
}

interface NoteRowModel {
  cells: Map<string, TdHTMLAttributes<HTMLTableCellElement>>;
  frontThumb: string | null;
  marks: Record<string, string[]>;
  tagPlan: TagPlan | null;
}

interface NoteRowProps {
  canMove: boolean;
  canMoveDown: boolean;
  canMoveUp: boolean;
  canReorder: boolean;
  columns: TableColumn[];
  dropPlacement: DropPlacement | null;
  findMarks: Record<string, string[]> | null;
  handlers: RowHandlers & DragRowHandlers;
  index: number;
  isActive: boolean;
  isDragging: boolean;
  isFindCurrent: boolean;
  isSelected: boolean;
  model: NoteRowModel;
  note: Note;
  reorderRail: boolean;
  showGutter: boolean;
  totalColumnCount: number;
}

export const NoteRow = memo(function NoteRow({
  canMove,
  canMoveDown,
  canMoveUp,
  canReorder,
  columns,
  dropPlacement,
  findMarks,
  handlers,
  index,
  isActive,
  isDragging,
  isFindCurrent,
  isSelected,
  model,
  note,
  reorderRail,
  showGutter,
  totalColumnCount,
}: NoteRowProps) {
  // The dev readout counts the distinct rows that ran in the current commit.
  // Its set lives on a global that exists only while the readout is mounted,
  // so the optional call costs nothing when the readout is off and the whole
  // branch is dropped from production builds.
  if (import.meta.env.DEV) {
    const perfRows = (
      globalThis as typeof globalThis & {
        __noteHarborPerfRows?: Set<number>;
      }
    ).__noteHarborPerfRows;

    perfRows?.add(note.id);
  }

  const zebra = index % 2 === 1;
  const noteLabel = noteRowLabel(note);
  // Filter and find marks share one cell treatment: a term found by either
  // should read the same way, and merging keeps a term matched by both from
  // being marked twice.
  const rowMarks = useMemo(() => {
    if (!findMarks || !Object.keys(findMarks).length) {
      return model.marks;
    }

    const merged = { ...model.marks };

    for (const [key, terms] of Object.entries(findMarks)) {
      merged[key] = [...new Set([...(merged[key] ?? []), ...terms])];
    }

    return merged;
  }, [findMarks, model.marks]);

  // An image file can be missing — an archive moved between machines, a scrape
  // whose file never landed — and a broken-image glyph with alt text spilling
  // out of a 56px box is worse than the dash every other empty cell shows.
  // Remembering the failed source instead of a boolean lets a refetched note
  // (whose image path carries a new version) try again.
  const [failedThumbSrc, setFailedThumbSrc] = useState<string | null>(null);
  const thumbFailed =
    failedThumbSrc != null && failedThumbSrc === model.frontThumb;

  const rowRef = useCallback(
    (element: HTMLTableRowElement | null) =>
      handlers.onRowElement(note.id, element),
    [handlers, note.id],
  );
  const thumbWrapRef = useCallback(
    (element: HTMLSpanElement | null) =>
      handlers.onThumbElement(note.id, element),
    [handlers, note.id],
  );
  const actionsRef = useCallback(
    (instance: ActionsMenuHandle | null) =>
      handlers.onActionsRef(note.id, instance),
    [handlers, note.id],
  );

  // The row model already carries every cell's class, pinned offset and
  // derived content; the row only spreads it onto the <td>.
  function cellAttributes(column: TableColumn) {
    return model.cells.get(column.key) ?? {};
  }

  function renderReorderCell(column: TableColumn) {
    return (
      <td
        {...cellAttributes(column)}
        onClick={(event) => event.stopPropagation()}
      >
        {reorderRail ? (
          <button
            aria-label={`Reorder ${noteLabel}`}
            className="drag-handle"
            draggable={canReorder}
            tabIndex={-1}
            title="Drag to reorder · Alt+Up/Down to move"
            onClick={(event) => event.stopPropagation()}
            onDragEnd={() => handlers.onDragEnd()}
            onDragStart={(event) => handlers.onDragStart(note, event)}
            type="button"
          >
            <span className="drag-handle-dots" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
          </button>
        ) : null}
      </td>
    );
  }

  function renderSelectionCell(column: TableColumn) {
    // The 44px cell toggles its row's selection; a pointer on the box itself
    // lands on the input's own change. See the stylesheet for the geometry.
    function handleClick(event: ReactMouseEvent<HTMLTableCellElement>) {
      event.stopPropagation();

      if (event.target === event.currentTarget) {
        handlers.onToggleSelection(note.id);
      }
    }

    return (
      <td onClick={handleClick} {...cellAttributes(column)}>
        <input
          aria-label={`Select ${noteLabel}`}
          checked={isSelected}
          onChange={() => handlers.onToggleSelection(note.id)}
          type="checkbox"
        />
      </td>
    );
  }

  function renderOrderCell(column: TableColumn) {
    const orderTitle =
      note.display_order == null ? undefined : String(note.display_order);

    return (
      <td {...cellAttributes(column)} title={orderTitle}>
        {note.display_order ?? <span className="muted">-</span>}
      </td>
    );
  }

  function renderThumbnailCell(column: TableColumn) {
    return (
      <td {...cellAttributes(column)}>
        {model.frontThumb && !thumbFailed ? (
          <span
            className="table-thumb-wrap"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                handlers.onThumbLeave(note.id);
              }
            }}
            onFocus={() => handlers.onThumbEnter(note.id)}
            onMouseEnter={() => handlers.onThumbEnter(note.id)}
            onMouseLeave={() => handlers.onThumbLeave(note.id)}
            ref={thumbWrapRef}
          >
            <img
              alt={`${noteLabel} front`}
              className="table-thumb"
              decoding="async"
              loading="lazy"
              onError={() => setFailedThumbSrc(model.frontThumb)}
              src={model.frontThumb}
            />
          </span>
        ) : (
          <span className="muted">-</span>
        )}
      </td>
    );
  }

  function renderDataCell(column: TableColumn) {
    // The cell clips to one line (see the stylesheet), so a long value cannot
    // grow the row past the virtualizer's fixed height. The title carries the
    // whole value to a pointer; an empty field gets no tooltip.
    const value = noteField(note, column.key);
    const title = textValue(value ?? "").trim() || undefined;
    // An empty field reads as the same muted dash the tags, grade and
    // thumbnail cells use, so one absence never looks like two different
    // things across a row.
    const empty = !textValue(value ?? "").trim();

    if (column.isTags) {
      return (
        <td {...cellAttributes(column)}>
          <TagsCell
            onApplyFilter={handlers.onApplyTagFilter}
            tagPlan={model.tagPlan}
            tags={note.tags}
          />
        </td>
      );
    }

    if (column.key === "grade") {
      // Grade is the first attribute a collector compares across a row, and
      // the one the catalogue is bought and sold on. It reads as a value, not
      // as more body text: tabular figures so columns of grades line up, and
      // a tint that separates the uncirculated band from the rest.
      const gradeValue = String(note.grade ?? "").trim();

      if (!gradeValue) {
        return (
          <td {...cellAttributes(column)}>
            <span className="muted">-</span>
          </td>
        );
      }

      const tier = gradeTier(gradeValue);

      return (
        <td {...cellAttributes(column)} title={gradeValue}>
          <span className={`table-grade table-grade--${tier}`}>
            {highlightTerms(gradeValue, rowMarks.grade)}
          </span>
        </td>
      );
    }

    if (column.key === "denomination") {
      // The denomination is the note's source link: collectors expect it to
      // open the page the note came from, not the slideshow. The row itself
      // and the row menu's Open item still reach the Note slideshow. A note
      // without a source URL renders as plain text.
      return (
        <td {...cellAttributes(column)} title={title}>
          {empty ? (
            <span className="muted">-</span>
          ) : note.url ? (
            <a
              draggable={false}
              href={note.url}
              onClick={(event) => event.stopPropagation()}
              rel="noreferrer"
              target="_blank"
            >
              {highlightTerms(note.denomination, rowMarks.denomination)}
            </a>
          ) : (
            highlightTerms(note.denomination, rowMarks.denomination)
          )}
        </td>
      );
    }

    return (
      <td {...cellAttributes(column)} title={title}>
        {empty ? (
          <span className="muted">-</span>
        ) : (
          highlightTerms(value, rowMarks[column.key])
        )}
      </td>
    );
  }

  function renderActionsCell(column: TableColumn) {
    const items: ActionsMenuItem[] = [
      {
        key: "open",
        icon: "open",
        label: "Open",
        onSelect: () => handlers.onOpenNote(note.id),
      },
      {
        key: "edit",
        icon: "edit",
        label: "Edit",
        onSelect: () => handlers.onEditNote(note.id),
        shortcut: "e",
      },
      {
        key: "copy",
        icon: "copy",
        label: "Copy details",
        onSelect: () => handlers.onCopyNote(note),
        shortcut: "c",
      },
      {
        key: "insert",
        icon: "insert",
        label: "Insert note below",
        onSelect: () => handlers.onInsertNoteAfter(note.id),
        shortcut: "a",
      },
    ];

    if (note.url) {
      items.push({
        key: "source",
        icon: "source",
        label: "Open source",
        href: note.url,
      });
    }

    if (canMove) {
      items.push({
        key: "move",
        icon: "move",
        label: "Move to…",
        onSelect: () => handlers.onMoveNote(note.id),
      });
    }

    if (canReorder) {
      // This menu is row-scoped: it moves this row alone, even when other
      // rows are selected. Moving a selection is the bulk bar's job.
      items.push(
        {
          key: "move-up",
          icon: "arrow-up",
          label: "Move up",
          disabled: !canMoveUp,
          onSelect: () => handlers.onReorderNote(note.id, -1),
        },
        {
          key: "move-down",
          icon: "arrow-down",
          label: "Move down",
          disabled: !canMoveDown,
          onSelect: () => handlers.onReorderNote(note.id, 1),
        },
      );
    }

    items.push({
      key: "delete",
      icon: "delete",
      label: "Delete",
      onSelect: () => handlers.onDeleteNote(note.id),
      danger: true,
      // Delete is destructive and always closes the menu: the rule sets it
      // apart, whether Move to… precedes it or not.
      separated: true,
      shortcut: "d",
    });

    return (
      <td {...cellAttributes(column)}>
        <ActionsMenu
          items={items}
          label={`Actions for ${noteLabel}`}
          ref={actionsRef}
          shortcut="o"
        />
      </td>
    );
  }

  function renderCell(column: TableColumn) {
    switch (column.kind) {
      case "reorder":
        return renderReorderCell(column);
      case "selection":
        return renderSelectionCell(column);
      case "order":
        return renderOrderCell(column);
      case "thumbnail":
        return renderThumbnailCell(column);
      case "data":
        return renderDataCell(column);
      case "actions":
        return renderActionsCell(column);
      default:
        return null;
    }
  }

  function rowClassName() {
    return [
      "table-row-link",
      zebra ? "table-row-link--zebra" : null,
      isDragging ? "table-row-link--dragging" : null,
      isSelected ? "table-row-link--selected" : null,
      isActive ? "table-row-link--active" : null,
      isFindCurrent ? "table-row-link--find-current" : null,
    ]
      .filter(Boolean)
      .join(" ");
  }

  return (
    <Fragment>
      {dropPlacement === "before" ? (
        <tr className="table-drop-placeholder-row" aria-hidden="true">
          <td
            className="table-drop-placeholder-cell"
            colSpan={totalColumnCount}
          >
            <span className="table-drop-placeholder-line" />
          </td>
        </tr>
      ) : null}
      <tr
        aria-current={isFindCurrent ? "true" : undefined}
        aria-keyshortcuts={
          reorderRail ? "Alt+ArrowUp Alt+ArrowDown" : undefined
        }
        className={rowClassName()}
        data-index={index}
        onBlur={(event) => handlers.onRowBlur(note, event)}
        onClick={(event) => handlers.onRowClick(note, event)}
        onDragLeave={(event) => handlers.onRowDragLeave(note, event)}
        onDragOver={(event) => handlers.onRowDragOver(note, event)}
        onDrop={(event) => handlers.onRowDrop(note, event)}
        onFocus={() => handlers.onRowFocus(note)}
        onKeyDown={(event) => handlers.onRowKeyDown(note, event)}
        onMouseDown={() => handlers.onRowMouseDown()}
        onMouseUp={() => handlers.onRowMouseUp()}
        ref={rowRef}
        tabIndex={0}
      >
        {columns.map((column) => (
          <Fragment key={column.key}>{renderCell(column)}</Fragment>
        ))}
        {showGutter ? (
          <td aria-hidden="true" className="table-gutter-cell" />
        ) : null}
      </tr>
      {dropPlacement === "after" ? (
        <tr className="table-drop-placeholder-row" aria-hidden="true">
          <td
            className="table-drop-placeholder-cell"
            colSpan={totalColumnCount}
          >
            <span className="table-drop-placeholder-line" />
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
});
