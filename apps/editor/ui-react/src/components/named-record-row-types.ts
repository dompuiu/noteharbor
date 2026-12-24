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

export default interface NamedRecordRowTypes<T extends NamedRecord> {
  readonly NamedRecordRowProperties: NamedRecordRowProperties<T>;
}
