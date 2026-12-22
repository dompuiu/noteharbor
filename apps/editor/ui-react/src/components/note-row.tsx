import {
  Fragment,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  memo,
  useState,
} from "react";
import ActionsMenu from "./actions-menu";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import TagsCell from "./tags-cell";
import noteRowModelModule from "../lib/note-row-model";
import tableCellsModule from "../lib/table-cells";
import tableColumnsModule from "../lib/table-columns";
import textValue from "../lib/text";

// One note row. The memo boundary lives here: props are plain values plus one
// Stable `handlers` object, so moving the cursor, ticking a checkbox or
// Hovering a thumbnail re-renders only the rows whose props changed.
//
// The contract, and what must stay true of it:
//
// - `note`: the server object itself. Its identity is stable until a refetch,
//   So a parent commit cannot make a row render by rebuilding a copy of it.
// - `index`: the note's position in the filtered list. Zebra parity reads it,
//   And it only changes when the list does.
// - `isSelected`, `isActive`, `isDragging`, `isFindCurrent`, `dropPlacement`:
//   The row-level facts the table owns. `isFindCurrent` marks the note the
//   Transient find bar is on.
// - `findMarks`: the terms the find query matched in this row, or undefined. It is
//   Kept outside `model` so a find keystroke only reaches the rows whose marks
//   Changed; the row merges it with the filter marks before painting cells.
// - `model`: everything derived from the note and the table geometry — filter
//   Marks, each cell's class and pinned offset, the thumbnail, the tags plan.
//   It is bundled because all of it is rebuilt together when the note, the
//   Columns or the filter change, and a row must never recompute any of it.
// - `columns`, `showGutter`, `totalColumnCount`, `canReorder`: the table's
//   Structure at this commit. `canMove` hides the menu's Move to… when the
//   Workspace has one collection.
// - `reorderRail`: whether this view paints the reorder rail at all. It stays
//   True while an order save is in flight, so the rail never blanks mid-save;
//   `canReorder` is what gates the drop, not the paint.
// - `canMoveUp`, `canMoveDown`: the menu's Move up / Move down state. The menu
//   Moves this row alone; a selection is moved from the bulk bar.
// - `handlers`: one object with a stable identity; every member reads live
//   State through a ref instead of closing over it.
//
// Nothing here may become a fresh object, array or function per parent render:
// A new `columns` array or an inline handler re-renders every row, which is the
// Cost this boundary exists to avoid.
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

interface NoteRowProperties {
  canMove: boolean;
  canMoveDown: boolean;
  canMoveUp: boolean;
  canReorder: boolean;
  columns: DomainTypes.TableColumn[];
  dropPlacement: TableViewTypes.DropPlacement | undefined;
  findMarks: Record<string, string[]> | undefined;
  handlers: TableViewTypes.RowHandlers & TableViewTypes.DragRowHandlers;
  index: number;
  isActive: boolean;
  isDragging: boolean;
  isFindCurrent: boolean;
  isSelected: boolean;
  model: TableViewTypes.NoteRowModel;
  note: DomainTypes.Note;
  reorderRail: boolean;
  showGutter: boolean;
  totalColumnCount: number;
}

interface TableDropPlaceholderRowProperties {
  totalColumnCount: number;
}

const { gradeTier, noteField } = tableColumnsModule,
  { highlightTerms } = tableCellsModule,
  { noteRowLabel } = noteRowModelModule,
  resolveRowStateClass = function resolveRowStateClass(
    isActive: boolean,
    elementClass: string,
  ): string | undefined {
    if (isActive) {
      return elementClass;
    }
    return;
  },
  resolveAriaCurrent = function resolveAriaCurrent(
    isFindCurrent: boolean,
  ): "true" | undefined {
    if (isFindCurrent) {
      return "true";
    }
    return;
  },
  mergeRowMarks = function mergeRowMarks(
    findMarks: Record<string, string[]> | undefined,
    marks: Record<string, string[]>,
  ): Record<string, string[]> {
    if (!findMarks || Object.keys(findMarks).length === 0) {
      return marks;
    }

    const merged = { ...marks };

    for (const [key, terms] of Object.entries(findMarks)) {
      const nextMarks = new Set(merged[key]);
      for (const term of terms) {
        nextMarks.add(term);
      }
      merged[key] = [...nextMarks];
    }

    return merged;
  },
  resolveAriaKeyshortcuts = function resolveAriaKeyshortcuts(
    isReorderRail: boolean,
  ): string | undefined {
    if (isReorderRail) {
      return "Alt+ArrowUp Alt+ArrowDown";
    }
    return;
  },
  // An empty field reads as the same muted dash the tags, grade and
  // Thumbnail cells use, so one absence never looks like two different
  // Things across a row.
  resolvePlainDataContent = function resolvePlainDataContent(
    value: unknown,
    isEmpty: boolean,
    marks: string[] | undefined,
  ): ReactNode {
    if (isEmpty) {
      return <span className="muted">-</span>;
    }
    return highlightTerms(value, marks);
  },
  DragHandleDots = function DragHandleDots() {
    return (
      <span className="drag-handle-dots" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
    );
  },
  TableDropPlaceholderRow = function TableDropPlaceholderRow({
    totalColumnCount,
  }: TableDropPlaceholderRowProperties) {
    return (
      <tr className="table-drop-placeholder-row" aria-hidden="true">
        <td className="table-drop-placeholder-cell" colSpan={totalColumnCount}>
          <span className="table-drop-placeholder-line" />
        </td>
      </tr>
    );
  },
  NoteRow = memo(function NoteRow({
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
  }: NoteRowProperties) {
    // The dev readout counts the distinct rows that ran in the current commit.
    // Its set lives on a global that exists only while the readout is mounted,
    // So the optional call costs nothing when the readout is off and the whole
    // Branch is dropped from production builds.
    if (import.meta.env.DEV) {
      const performanceRows = (
        globalThis as typeof globalThis & {
          __noteHarborPerformanceRows?: Set<number>;
        }
      ).__noteHarborPerformanceRows;

      performanceRows?.add(note.id);
    }

    const isZebra = index % 2 === 1,
      noteLabel = noteRowLabel(note),
      // An image file can be missing — an archive moved between machines, a scrape
      // Whose file never landed — and a broken-image glyph with alt text spilling
      // Out of a 56px box is worse than the dash every other empty cell shows.
      // Remembering the failed source instead of a boolean lets a refetched note
      // (whose image path carries a new version) try again.
      [failedThumbSource, setFailedThumbSource] = useState<
        string | undefined
      >(),
      isThumbFailed =
        failedThumbSource != undefined &&
        failedThumbSource === model.frontThumb,
      rowReference = function rowReference(
        element: HTMLTableRowElement | null,
      ) {
        handlers.onRowElement(note.id, element);
      },
      thumbWrapReference = function thumbWrapReference(
        element: HTMLSpanElement | null,
      ) {
        handlers.onThumbElement(note.id, element);
      },
      actionsReference = function actionsReference(
        instance: TableViewTypes.ActionsMenuHandle | null,
      ) {
        handlers.onActionsRef(note.id, instance);
      },
      // Filter and find marks share one cell treatment: a term found by either
      // Should read the same way, and merging keeps a term matched by both from
      // Being marked twice.
      rowMarks = mergeRowMarks(findMarks, model.marks),
      // The row model already carries every cell's class, pinned offset and
      // Derived content; the row only spreads it onto the <td>.
      cellAttributes = function cellAttributes(
        column: DomainTypes.TableColumn,
      ) {
        return model.cells.get(column.key) ?? {};
      },
      renderReorderCell = function renderReorderCell(
        column: DomainTypes.TableColumn,
      ) {
        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
            onClick={(event) => event.stopPropagation()}
          >
            {Boolean(reorderRail) && (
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
                <DragHandleDots />
              </button>
            )}
          </td>
        );
      },
      handleSelectionCellClick = function handleSelectionCellClick(
        event: ReactMouseEvent<HTMLTableCellElement>,
      ) {
        event.stopPropagation();

        if (event.target === event.currentTarget) {
          handlers.onToggleSelection(note.id);
        }
      },
      renderSelectionCell = function renderSelectionCell(
        column: DomainTypes.TableColumn,
      ) {
        // The 44px cell toggles its row's selection; a pointer on the box itself
        // Lands on the input's own change. See the stylesheet for the geometry.
        return (
          <td
            onClick={handleSelectionCellClick}
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
          >
            <input
              aria-label={`Select ${noteLabel}`}
              checked={isSelected}
              onChange={() => handlers.onToggleSelection(note.id)}
              type="checkbox"
            />
          </td>
        );
      },
      renderOrderCell = function renderOrderCell(
        column: DomainTypes.TableColumn,
      ) {
        let orderTitle;
        if (note.display_order == undefined) {
          orderTitle = undefined;
        } else {
          orderTitle = String(note.display_order);
        }

        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
            title={orderTitle}
          >
            {note.display_order ?? <span className="muted">-</span>}
          </td>
        );
      },
      renderThumbnailCell = function renderThumbnailCell(
        column: DomainTypes.TableColumn,
      ) {
        let content;
        if (model.frontThumb && !isThumbFailed) {
          content = (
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
              ref={thumbWrapReference}
            >
              <img
                alt={`${noteLabel} front`}
                className="table-thumb"
                decoding="async"
                loading="lazy"
                onError={() => setFailedThumbSource(model.frontThumb)}
                src={model.frontThumb}
              />
            </span>
          );
        } else {
          content = <span className="muted">-</span>;
        }
        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
          >
            {content}
          </td>
        );
      },
      renderTagsDataCell = function renderTagsDataCell(
        column: DomainTypes.TableColumn,
      ) {
        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
          >
            <TagsCell
              onApplyFilter={handlers.onApplyTagFilter}
              tagPlan={model.tagPlan}
              tags={note.tags}
            />
          </td>
        );
      },
      renderGradeDataCell = function renderGradeDataCell(
        column: DomainTypes.TableColumn,
      ) {
        // Grade is the first attribute a collector compares across a row, and
        // The one the catalogue is bought and sold on. It reads as a value, not
        // As more body text: tabular figures so columns of grades line up, and
        // A tint that separates the uncirculated band from the rest.
        const gradeValue = String(note.grade ?? "").trim();

        if (!gradeValue) {
          return (
            <td
              className={cellAttributes(column).elementClass}
              style={cellAttributes(column).style}
            >
              <span className="muted">-</span>
            </td>
          );
        }

        {
          const tier = gradeTier(gradeValue);

          return (
            <td
              className={cellAttributes(column).elementClass}
              style={cellAttributes(column).style}
              title={gradeValue}
            >
              <span className={`table-grade table-grade--${tier}`}>
                {highlightTerms(gradeValue, rowMarks.grade)}
              </span>
            </td>
          );
        }
      },
      renderDenominationDataCell = function renderDenominationDataCell(
        column: DomainTypes.TableColumn,
        title: string | undefined,
        isEmpty: boolean,
      ) {
        // The denomination is the note's source link: collectors expect it to
        // Open the page the note came from, not the slideshow. The row itself
        // And the row menu's Open item still reach the Note slideshow. A note
        // Without a source URL renders as plain text.
        let content;
        if (isEmpty) {
          content = <span className="muted">-</span>;
        } else if (note.url) {
          content = (
            <a
              draggable={false}
              href={note.url}
              onClick={(event) => event.stopPropagation()}
              rel="noreferrer"
              target="_blank"
            >
              {highlightTerms(note.denomination, rowMarks.denomination)}
            </a>
          );
        } else {
          content = highlightTerms(note.denomination, rowMarks.denomination);
        }
        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
            title={title}
          >
            {content}
          </td>
        );
      },
      renderPlainDataCell = function renderPlainDataCell(
        column: DomainTypes.TableColumn,
        title: string | undefined,
        content: ReactNode,
      ) {
        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
            title={title}
          >
            {content}
          </td>
        );
      },
      renderDataCell = function renderDataCell(
        column: DomainTypes.TableColumn,
      ) {
        // The cell clips to one line (see the stylesheet), so a long value cannot
        // Grow the row past the virtualizer's fixed height. The title carries the
        // Whole value to a pointer; an empty field gets no tooltip.
        const value = noteField(note, column.key);

        if (column.isTags) {
          return renderTagsDataCell(column);
        }

        if (column.key === "grade") {
          return renderGradeDataCell(column);
        }

        {
          const title = textValue(value ?? "").trim() || undefined,
            isEmpty = !textValue(value ?? "").trim();

          if (column.key === "denomination") {
            return renderDenominationDataCell(column, title, isEmpty);
          }

          return renderPlainDataCell(
            column,
            title,
            resolvePlainDataContent(value, isEmpty, rowMarks[column.key]),
          );
        }
      },
      renderActionsCell = function renderActionsCell(
        column: DomainTypes.TableColumn,
      ) {
        const items: ActionsMenuItem[] = [
          {
            icon: "open",
            key: "open",
            label: "Open",
            onSelect: () => handlers.onOpenNote(note.id),
          },
          {
            icon: "edit",
            key: "edit",
            label: "Edit",
            onSelect: () => handlers.onEditNote(note.id),
            shortcut: "e",
          },
          {
            icon: "copy",
            key: "copy",
            label: "Copy details",
            onSelect: () => handlers.onCopyNote(note),
            shortcut: "c",
          },
          {
            icon: "insert",
            key: "insert",
            label: "Insert note below",
            onSelect: () => handlers.onInsertNoteAfter(note.id),
            shortcut: "a",
          },
        ];

        if (note.url) {
          items.push({
            href: note.url,
            icon: "source",
            key: "source",
            label: "Open source",
          });
        }

        if (canMove) {
          items.push({
            icon: "move",
            key: "move",
            label: "Move to…",
            onSelect: () => handlers.onMoveNote(note.id),
          });
        }

        if (canReorder) {
          // This menu is row-scoped: it moves this row alone, even when other
          // Rows are selected. Moving a selection is the bulk bar's job.
          items.push(
            {
              disabled: !canMoveUp,
              icon: "arrow-up",
              key: "move-up",
              label: "Move up",
              onSelect: () => handlers.onReorderNote(note.id, -1),
            },
            {
              disabled: !canMoveDown,
              icon: "arrow-down",
              key: "move-down",
              label: "Move down",
              onSelect: () => handlers.onReorderNote(note.id, 1),
            },
          );
        }

        items.push({
          danger: true,
          icon: "delete",
          key: "delete",
          label: "Delete",
          onSelect: () => handlers.onDeleteNote(note.id),
          // Delete is destructive and always closes the menu: the rule sets it
          // Apart, whether Move to… precedes it or not.
          separated: true,
          shortcut: "d",
        });

        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
          >
            <ActionsMenu
              items={items}
              label={`Actions for ${noteLabel}`}
              ref={actionsReference}
              shortcut="o"
            />
          </td>
        );
      },
      renderCell = function renderCell(column: DomainTypes.TableColumn) {
        switch (column.kind) {
          case "reorder": {
            return renderReorderCell(column);
          }
          case "selection": {
            return renderSelectionCell(column);
          }
          case "order": {
            return renderOrderCell(column);
          }
          case "thumbnail": {
            return renderThumbnailCell(column);
          }
          case "data": {
            return renderDataCell(column);
          }
          case "actions": {
            return renderActionsCell(column);
          }
          default: {
            return;
          }
        }
      },
      rowClassName = function rowClassName() {
        return [
          "table-row-link",
          resolveRowStateClass(isZebra, "table-row-link--zebra"),
          resolveRowStateClass(isDragging, "table-row-link--dragging"),
          resolveRowStateClass(isSelected, "table-row-link--selected"),
          resolveRowStateClass(isActive, "table-row-link--active"),
          resolveRowStateClass(isFindCurrent, "table-row-link--find-current"),
        ]
          .filter(Boolean)
          .join(" ");
      };

    return (
      <>
        {dropPlacement === "before" && (
          <TableDropPlaceholderRow totalColumnCount={totalColumnCount} />
        )}
        <tr
          aria-current={resolveAriaCurrent(isFindCurrent)}
          aria-keyshortcuts={resolveAriaKeyshortcuts(reorderRail)}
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
          ref={rowReference}
          tabIndex={0}
        >
          {columns.map((column) => {
            const returnValue = (
              <Fragment key={column.key}>{renderCell(column)}</Fragment>
            );
            return returnValue;
          })}
          {Boolean(showGutter) && (
            <td aria-hidden="true" className="table-gutter-cell" />
          )}
        </tr>
        {dropPlacement === "after" && (
          <TableDropPlaceholderRow totalColumnCount={totalColumnCount} />
        )}
      </>
    );
  });

export default NoteRow;
