import type { NamedRecord, NamedRecordsColumn } from "../lib/namedRecords";
import type {
  DragEvent as ReactDragEvent,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
} from "react";

interface NamedRecordRowProps<T extends NamedRecord> {
  canReorder: boolean;
  draftName: string;
  extraColumns: NamedRecordsColumn<T>[];
  isBusy: boolean;
  isDragging: boolean;
  isEditing: boolean;
  isFocused: boolean;
  onBeginEdit: () => void;
  onCancelEdit: () => void;
  onCommitEdit: () => void;
  onDelete: () => void;
  onDraftNameChange: (name: string) => void;
  onDragEnd: () => void;
  onDragLeave: (event: ReactDragEvent<HTMLTableRowElement>) => void;
  onDragOver: (event: ReactDragEvent<HTMLTableRowElement>) => void;
  onDragStart: (event: ReactDragEvent<HTMLButtonElement>) => void;
  onDrop: (event: ReactDragEvent<HTMLTableRowElement>) => void;
  onEditKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onFocus: () => void;
  onMouseDown: () => void;
  onMouseUp: () => void;
  onRowBlur: (event: ReactFocusEvent<HTMLTableRowElement>) => void;
  onRowKeyDown: (event: ReactKeyboardEvent<HTMLTableRowElement>) => void;
  onSetDefault: () => void;
  record: T;
  registerRow: (element: HTMLTableRowElement | null) => void;
}

/* One saved record: its drag grip when the caller allows reordering, the name
   (or the field that edits it), the caller's extra columns, the default star,
   and the rename/delete pair. The table owns the state and passes it down. */
export const NamedRecordRow = function NamedRecordRow<T extends NamedRecord>({
  canReorder,
  draftName,
  extraColumns,
  isBusy,
  isDragging,
  isEditing,
  isFocused,
  onBeginEdit,
  onCancelEdit,
  onCommitEdit,
  onDelete,
  onDraftNameChange,
  onDragEnd,
  onDragLeave,
  onDragOver,
  onDragStart,
  onDrop,
  onEditKeyDown,
  onFocus,
  onMouseDown,
  onMouseUp,
  onRowBlur,
  onRowKeyDown,
  onSetDefault,
  record,
  registerRow,
}: NamedRecordRowProps<T>) {
  let resolvedClassName,
    resolvedClassName2,
    resolvedClassName3,
    content,
    resolvedAriaLabel,
    resolvedClassName4,
    content2,
    content3;
  if (isFocused) {
    resolvedClassName = " named-record-row--focused";
  } else {
    resolvedClassName = "";
  }

  if (isEditing) {
    resolvedClassName2 = " named-record-row--editing";
  } else {
    resolvedClassName2 = "";
  }

  if (isDragging) {
    resolvedClassName3 = " named-record-row--dragging";
  } else {
    resolvedClassName3 = "";
  }

  if (isEditing) {
    content = (
      <input
        aria-label={`Rename ${record.name}`}
        className="named-records-name-input"
        disabled={isBusy}
        onKeyDown={onEditKeyDown}
        onChange={(event) => onDraftNameChange(event.target.value)}
        value={draftName}
      />
    );
  } else {
    content = record.name;
  }

  if (record.isDefault) {
    resolvedAriaLabel = `${record.name} is the default`;
  } else {
    resolvedAriaLabel = `Mark ${record.name} as default`;
  }

  if (record.isDefault) {
    resolvedClassName4 = " named-record-star--on";
  } else {
    resolvedClassName4 = "";
  }

  if (record.isDefault) {
    content2 = "★";
  } else {
    content2 = "☆";
  }

  if (isEditing) {
    content3 = (
      <div className="inline-actions">
        <button
          className="button button-primary"
          disabled={isBusy}
          onClick={onCommitEdit}
          type="button"
        >
          Save
        </button>
        <button
          className="button"
          disabled={isBusy}
          onClick={onCancelEdit}
          type="button"
        >
          Cancel
        </button>
      </div>
    );
  } else {
    content3 = (
      <div className="inline-actions">
        <button
          aria-label={`Rename ${record.name}`}
          className="icon-link"
          data-shortcut="e"
          disabled={isBusy}
          onClick={onBeginEdit}
          type="button"
        >
          <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
            <path
              d="M4 20h4l10-10-4-4L4 16v4z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M12 6l4 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
        </button>
        <button
          aria-label={`Delete ${record.name}`}
          className="icon-link"
          data-shortcut="d"
          disabled={isBusy}
          onClick={onDelete}
          type="button"
        >
          <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
            <path
              d="M5 7h14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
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
        </button>
      </div>
    );
  }
  return (
    <tr
      className={`named-record-row${resolvedClassName}${resolvedClassName2}${resolvedClassName3}`}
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
      {Boolean(canReorder) && (
        <td className="named-records-drag-cell">
          <button
            aria-label={`Reorder ${record.name}`}
            className="drag-handle"
            draggable
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
            onDragEnd={onDragEnd}
            onDragStart={onDragStart}
            type="button"
          >
            <span aria-hidden="true" className="drag-handle-dots">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
          </button>
        </td>
      )}
      <td className="named-records-name-cell">{content}</td>
      {extraColumns.map((column) => (
        <td className={column.className} key={column.key}>
          {column.render(record)}
        </td>
      ))}
      <td className="named-records-default-cell">
        <button
          aria-label={resolvedAriaLabel}
          aria-pressed={record.isDefault}
          className={`named-record-star${resolvedClassName4}`}
          disabled={record.isDefault || isBusy}
          onClick={onSetDefault}
          type="button"
        >
          {content2}
        </button>
      </td>
      <td className="named-records-actions-cell">{content3}</td>
    </tr>
  );
};
