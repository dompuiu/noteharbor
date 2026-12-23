import type { JSX, ReactNode } from "react";
import type { NamedRecord, NamedRecordsColumn } from "../lib/named-records";

interface NamedRecordRowProperties<T extends NamedRecord> {
  readonly canReorder: boolean;
  readonly draftName: string;
  readonly extraColumns: readonly NamedRecordsColumn<T>[];
  readonly isBusy: boolean;
  readonly isDragging: boolean;
  readonly isEditing: boolean;
  readonly isFocused: boolean;
  readonly onBeginEdit: () => void;
  readonly onCancelEdit: () => void;
  readonly onCommitEdit: () => void;
  readonly onDelete: () => void;
  readonly onDraftNameChange: (name: string) => void;
  readonly onDragEnd: () => void;
  readonly onDragLeave: (
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onDragOver: (
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onDragStart: (
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onDrop: (
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onEditKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onFocus: () => void;
  readonly onMouseDown: () => void;
  readonly onMouseUp: () => void;
  readonly onRowBlur: (
    event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onRowKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onSetDefault: () => void;
  readonly record: T;
  readonly registerRow: (element: LockedHTMLTableRowElement | null) => void;
}

/* One saved record: its drag grip when the caller allows reordering, the name
   (or the field that edits it), the caller's extra columns, the default star,
   and the rename/delete pair. The table owns the state and passes it down. */
const modifierClass = function modifierClass(
    isActive: boolean,
    modifier: string,
  ): string {
    if (isActive) {
      return ` ${modifier}`;
    }
    return "";
  },
  recordNameContent = function recordNameContent<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): ReactNode {
    if (properties.isEditing) {
      return (
        <input
          aria-label={`Rename ${properties.record.name}`}
          className="named-records-name-input"
          disabled={properties.isBusy}
          onKeyDown={properties.onEditKeyDown}
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            properties.onDraftNameChange(event.target.value);
          }}
          value={properties.draftName}
        />
      );
    }
    return properties.record.name;
  },
  recordStarLabel = function recordStarLabel(record: NamedRecord): string {
    if (record.isDefault) {
      return `${record.name} is the default`;
    }
    return `Mark ${record.name} as default`;
  },
  recordStarContent = function recordStarContent(
    record: NamedRecord,
  ): ReactNode {
    if (record.isDefault) {
      return "★";
    }
    return "☆";
  },
  RenameRecordIcon = function RenameRecordIcon(): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <path
          d="M4 20h4l10-10-4-4L4 16v4z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M12 6l4 4" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  },
  DeleteRecordIcon = function DeleteRecordIcon(): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <path d="M5 7h14" fill="none" stroke="currentColor" strokeWidth="2" />
        <path
          d="M9 7V5h6v2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M8 7l1 12h6l1-12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    );
  },
  recordActionContent = function recordActionContent<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): ReactNode {
    if (properties.isEditing) {
      return (
        <div className="inline-actions">
          <button
            className="button button-primary"
            disabled={properties.isBusy}
            onClick={properties.onCommitEdit}
            type="button"
          >
            Save
          </button>
          <button
            className="button"
            disabled={properties.isBusy}
            onClick={properties.onCancelEdit}
            type="button"
          >
            Cancel
          </button>
        </div>
      );
    }
    return (
      <div className="inline-actions">
        <button
          aria-label={`Rename ${properties.record.name}`}
          className="icon-link"
          data-shortcut="e"
          disabled={properties.isBusy}
          onClick={properties.onBeginEdit}
          type="button"
        >
          <RenameRecordIcon />
        </button>
        <button
          aria-label={`Delete ${properties.record.name}`}
          className="icon-link"
          data-shortcut="d"
          disabled={properties.isBusy}
          onClick={properties.onDelete}
          type="button"
        >
          <DeleteRecordIcon />
        </button>
      </div>
    );
  },
  DragHandleDots = function DragHandleDots(): JSX.Element {
    return (
      <span aria-hidden="true" className="drag-handle-dots">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
    );
  },
  DragHandleButton = function DragHandleButton({
    onDragEnd,
    onDragStart,
    recordName,
  }: {
    readonly onDragEnd: () => void;
    readonly onDragStart: (
      event: LockedReactDragEvent<LockedHTMLButtonElement>,
    ) => void;
    readonly recordName: string;
  }): JSX.Element {
    return (
      <button
        aria-label={`Reorder ${recordName}`}
        className="drag-handle"
        draggable
        tabIndex={-1}
        onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) => {
          event.stopPropagation();
        }}
        onDragEnd={onDragEnd}
        onDragStart={onDragStart}
        type="button"
      >
        <DragHandleDots />
      </button>
    );
  },
  NamedRecordRow = function NamedRecordRow<T extends NamedRecord>(
    properties: NamedRecordRowProperties<T>,
  ): JSX.Element {
    const {
        canReorder,
        extraColumns,
        isBusy,
        isDragging,
        isEditing,
        isFocused,
        onDragEnd,
        onDragLeave,
        onDragOver,
        onDragStart,
        onDrop,
        onFocus,
        onMouseDown,
        onMouseUp,
        onRowBlur,
        onRowKeyDown,
        onSetDefault,
        record,
        registerRow,
      } = properties,
      focusedClass = modifierClass(isFocused, "named-record-row--focused"),
      editingClass = modifierClass(isEditing, "named-record-row--editing"),
      draggingClass = modifierClass(isDragging, "named-record-row--dragging"),
      starClass = modifierClass(record.isDefault, "named-record-star--on"),
      content = recordNameContent(properties),
      starLabel = recordStarLabel(record),
      starContent = recordStarContent(record),
      actionContent = recordActionContent(properties);
    return (
      <tr
        className={`named-record-row${focusedClass}${editingClass}${draggingClass}`}
        onBlur={onRowBlur}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onFocus={onFocus}
        onKeyDown={onRowKeyDown}
        onMouseDown={onMouseDown}
        onMouseUp={onMouseUp}
        ref={registerRow}
        tabIndex={0}
      >
        {canReorder && (
          <td className="named-records-drag-cell">
            <DragHandleButton
              onDragEnd={onDragEnd}
              onDragStart={onDragStart}
              recordName={record.name}
            />
          </td>
        )}
        <td className="named-records-name-cell">{content}</td>
        {extraColumns.map((column) => {
          const returnValue = (
            <td className={column.elementClass} key={column.key}>
              {column.render(record)}
            </td>
          );
          return returnValue;
        })}
        <td className="named-records-default-cell">
          <button
            aria-label={starLabel}
            aria-pressed={record.isDefault}
            className={`named-record-star${starClass}`}
            disabled={record.isDefault || isBusy}
            onClick={onSetDefault}
            type="button"
          >
            {starContent}
          </button>
        </td>
        <td className="named-records-actions-cell">{actionContent}</td>
      </tr>
    );
  };

export default NamedRecordRow;
