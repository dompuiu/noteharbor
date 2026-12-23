import { Fragment, type JSX, type ReactNode, memo, useState } from "react";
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
  readonly key: string;
  readonly icon: string;
  readonly label: string;
  readonly onSelect?: () => void;
  readonly href?: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  readonly separated?: boolean;
}

interface NoteRowProperties {
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dropPlacement: TableViewTypes.DropPlacement | undefined;
  readonly findMarks: Readonly<Record<string, readonly string[]>> | undefined;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly index: number;
  readonly isActive: boolean;
  readonly isDragging: boolean;
  readonly isFindCurrent: boolean;
  readonly isSelected: boolean;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly reorderRail: boolean;
  readonly showGutter: boolean;
  readonly totalColumnCount: number;
}

interface TableDropPlaceholderRowProperties {
  readonly totalColumnCount: number;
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
    return undefined;
  },
  resolveAriaCurrent = function resolveAriaCurrent(
    isFindCurrent: boolean,
  ): "true" | undefined {
    if (isFindCurrent) {
      return "true";
    }
    return undefined;
  },
  mergeRowMarks = function mergeRowMarks(
    findMarks: Readonly<Record<string, readonly string[]>> | undefined,
    marks: Readonly<Record<string, readonly string[]>>,
  ): Record<string, readonly string[]> {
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
    return undefined;
  },
  isDragEvent = function isDragEvent<Item extends LockedHTMLElement>(
    value: unknown,
  ): value is LockedReactDragEvent<Item> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  toDragHandler = function toDragHandler<Item extends LockedHTMLElement>(
    handler: (event: LockedReactDragEvent<Item>) => void,
  ): (event: unknown) => void {
    return function handleDragEvent(event: unknown): void {
      if (isDragEvent<Item>(event)) {
        handler(event);
      }
    };
  },
  resolveOrderTitle = function resolveOrderTitle(
    displayOrder: number | undefined,
  ): string | undefined {
    if (displayOrder === undefined) {
      return undefined;
    }
    return String(displayOrder);
  },
  // An empty field reads as the same muted dash the tags, grade and
  // Thumbnail cells use, so one absence never looks like two different
  // Things across a row.
  resolvePlainDataContent = function resolvePlainDataContent(
    value: unknown,
    isEmpty: boolean,
    marks: readonly string[] | undefined,
  ): ReactNode {
    if (isEmpty) {
      return <span className="muted">-</span>;
    }
    return highlightTerms(value, marks);
  },
  DragHandleDots = function DragHandleDots(): JSX.Element {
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
  }: TableDropPlaceholderRowProperties): JSX.Element {
    return (
      <tr className="table-drop-placeholder-row" aria-hidden="true">
        <td className="table-drop-placeholder-cell" colSpan={totalColumnCount}>
          <span className="table-drop-placeholder-line" />
        </td>
      </tr>
    );
  },
  NoteRowRender = function NoteRowRender({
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
  }: NoteRowProperties): JSX.Element {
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
        failedThumbSource !== undefined &&
        failedThumbSource === model.frontThumb,
      rowReference = function rowReference(
        element: LockedHTMLTableRowElement | null,
      ): void {
        handlers.onRowElement(note.id, element);
      },
      thumbWrapReference = function thumbWrapReference(
        element: LockedHTMLSpanElement | null,
      ): void {
        handlers.onThumbElement(note.id, element);
      },
      actionsReference = function actionsReference(
        instance: TableViewTypes.ActionsMenuHandle | null,
      ): void {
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
      ): TableViewTypes.StickyCellAttributes {
        return model.cells.get(column.key) ?? {};
      },
      renderReorderCell = function renderReorderCell(
        column: DomainTypes.TableColumn,
      ): JSX.Element {
        return (
          <td
            className={cellAttributes(column).elementClass}
            style={cellAttributes(column).style}
            onClick={(
              event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
            ) => {
              event.stopPropagation();
            }}
          >
            {reorderRail && (
              <button
                aria-label={`Reorder ${noteLabel}`}
                className="drag-handle"
                draggable={canReorder}
                tabIndex={-1}
                title="Drag to reorder · Alt+Up/Down to move"
                onClick={(
                  event: LockedReactMouseEvent<LockedHTMLButtonElement>,
                ) => {
                  event.stopPropagation();
                }}
                onDragEnd={() => {
                  handlers.onDragEnd();
                }}
                onDragStart={toDragHandler(
                  (event: LockedReactDragEvent<LockedHTMLButtonElement>) => {
                    handlers.onDragStart(note, event);
                  },
                )}
                type="button"
              >
                <DragHandleDots />
              </button>
            )}
          </td>
        );
      },
      handleSelectionCellClick = function handleSelectionCellClick(
        event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
      ): void {
        event.stopPropagation();

        if (event.target === event.currentTarget) {
          handlers.onToggleSelection(note.id);
        }
      },
      renderSelectionCell = function renderSelectionCell(
        column: DomainTypes.TableColumn,
      ): JSX.Element {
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
              onChange={() => {
                handlers.onToggleSelection(note.id);
              }}
              type="checkbox"
            />
          </td>
        );
      },
      renderOrderCell = function renderOrderCell(
        column: DomainTypes.TableColumn,
      ): JSX.Element {
        const orderTitle = resolveOrderTitle(note.display_order);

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
      ): JSX.Element {
        let content = <span className="muted">-</span>;
        if (
          model.frontThumb !== undefined &&
          model.frontThumb.length > 0 &&
          !isThumbFailed
        ) {
          content = (
            <span
              className="table-thumb-wrap"
              onBlur={(event: LockedReactFocusEvent<LockedHTMLSpanElement>) => {
                if (
                  !(event.relatedTarget instanceof Node) ||
                  !event.currentTarget.contains(event.relatedTarget)
                ) {
                  handlers.onThumbLeave(note.id);
                }
              }}
              onFocus={() => {
                handlers.onThumbEnter(note.id);
              }}
              onMouseEnter={() => {
                handlers.onThumbEnter(note.id);
              }}
              onMouseLeave={() => {
                handlers.onThumbLeave(note.id);
              }}
              ref={thumbWrapReference}
            >
              <img
                alt={`${noteLabel} front`}
                className="table-thumb"
                decoding="async"
                loading="lazy"
                onError={() => {
                  setFailedThumbSource(model.frontThumb);
                }}
                src={model.frontThumb}
              />
            </span>
          );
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
      ): JSX.Element {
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
      ): JSX.Element {
        // Grade is the first attribute a collector compares across a row, and
        // The one the catalogue is bought and sold on. It reads as a value, not
        // As more body text: tabular figures so columns of grades line up, and
        // A tint that separates the uncirculated band from the rest.
        const gradeValue = (note.grade ?? "").trim();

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
      ): JSX.Element {
        // The denomination is the note's source link: collectors expect it to
        // Open the page the note came from, not the slideshow. The row itself
        // And the row menu's Open item still reach the Note slideshow. A note
        // Without a source URL renders as plain text.
        let content = highlightTerms(note.denomination, rowMarks.denomination);
        if (isEmpty) {
          content = <span className="muted">-</span>;
        } else if (note.url !== undefined && note.url.length > 0) {
          content = (
            <a
              draggable={false}
              href={note.url}
              onClick={(
                event: LockedReactMouseEvent<LockedHTMLAnchorElement>,
              ) => {
                event.stopPropagation();
              }}
              rel="noreferrer"
              target="_blank"
            >
              {highlightTerms(note.denomination, rowMarks.denomination)}
            </a>
          );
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
        content: LockedReactNode,
      ): JSX.Element {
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
      ): JSX.Element {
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
      ): JSX.Element {
        const items: ActionsMenuItem[] = [
          {
            icon: "open",
            key: "open",
            label: "Open",
            onSelect: (): void => {
              handlers.onOpenNote(note.id);
            },
          },
          {
            icon: "edit",
            key: "edit",
            label: "Edit",
            onSelect: (): void => {
              handlers.onEditNote(note.id);
            },
            shortcut: "e",
          },
          {
            icon: "copy",
            key: "copy",
            label: "Copy details",
            onSelect: (): void => {
              handlers.onCopyNote(note);
            },
            shortcut: "c",
          },
          {
            icon: "insert",
            key: "insert",
            label: "Insert note below",
            onSelect: (): void => {
              handlers.onInsertNoteAfter(note.id);
            },
            shortcut: "a",
          },
        ];

        if (note.url !== undefined && note.url.length > 0) {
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
            onSelect: () => {
              handlers.onMoveNote(note.id);
            },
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
              onSelect: () => {
                handlers.onReorderNote(note.id, -1);
              },
            },
            {
              disabled: !canMoveDown,
              icon: "arrow-down",
              key: "move-down",
              label: "Move down",
              onSelect: () => {
                handlers.onReorderNote(note.id, 1);
              },
            },
          );
        }

        items.push({
          danger: true,
          icon: "delete",
          key: "delete",
          label: "Delete",
          onSelect: () => {
            handlers.onDeleteNote(note.id);
          },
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
      renderCell = function renderCell(
        column: DomainTypes.TableColumn,
      ): JSX.Element | undefined {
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
            return undefined;
          }
        }
      },
      rowClassName = function rowClassName(): string {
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
          onBlur={(event: LockedReactFocusEvent<LockedHTMLTableRowElement>) => {
            handlers.onRowBlur(note, event);
          }}
          onClick={(
            event: LockedReactMouseEvent<LockedHTMLTableRowElement>,
          ) => {
            handlers.onRowClick(note, event);
          }}
          onDragLeave={toDragHandler(
            (event: LockedReactDragEvent<LockedHTMLTableRowElement>) => {
              handlers.onRowDragLeave(note, event);
            },
          )}
          onDragOver={toDragHandler(
            (event: LockedReactDragEvent<LockedHTMLTableRowElement>) => {
              handlers.onRowDragOver(note, event);
            },
          )}
          onDrop={toDragHandler(
            (event: LockedReactDragEvent<LockedHTMLTableRowElement>) => {
              handlers.onRowDrop(note, event);
            },
          )}
          onFocus={() => {
            handlers.onRowFocus(note);
          }}
          onKeyDown={(
            event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
          ) => {
            handlers.onRowKeyDown(note, event);
          }}
          onMouseDown={() => {
            handlers.onRowMouseDown();
          }}
          onMouseUp={() => {
            handlers.onRowMouseUp();
          }}
          ref={rowReference}
          tabIndex={0}
        >
          {columns.map((column) => {
            const returnValue = (
              <Fragment key={column.key}>{renderCell(column)}</Fragment>
            );
            return returnValue;
          })}
          {showGutter && (
            <td aria-hidden="true" className="table-gutter-cell" />
          )}
        </tr>
        {dropPlacement === "after" && (
          <TableDropPlaceholderRow totalColumnCount={totalColumnCount} />
        )}
      </>
    );
  },
  NoteRow = memo(NoteRowRender);

export default NoteRow;
