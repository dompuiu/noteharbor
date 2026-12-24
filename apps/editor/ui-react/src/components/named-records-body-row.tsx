import namedRecordsModule, {
  type NamedRecord,
  type NamedRecordsColumn,
} from "../lib/named-records";
import type { JSX } from "react";
import NamedRecordRow from "./named-record-row";
import type NamedRecordsTableTypes from "./named-records-table-types";

type GridProperties<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["gridProperties"];
type NamedRecordBodyRowProperties<T extends NamedRecord> = GridProperties<T> & {
  readonly record: T;
};

interface RowProperties<T extends NamedRecord> {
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

type RowStateProperties<T extends NamedRecord> = Pick<
  RowProperties<T>,
  | "canReorder"
  | "draftName"
  | "extraColumns"
  | "isBusy"
  | "isDragging"
  | "isEditing"
  | "isFocused"
  | "record"
>;
type RowDragProperties<T extends NamedRecord> = Pick<
  RowProperties<T>,
  "onDragEnd" | "onDragLeave" | "onDragOver" | "onDragStart" | "onDrop"
>;
type RowEditProperties<T extends NamedRecord> = Pick<
  RowProperties<T>,
  | "onBeginEdit"
  | "onCancelEdit"
  | "onCommitEdit"
  | "onDelete"
  | "onDraftNameChange"
  | "onEditKeyDown"
  | "onSetDefault"
>;
type RowMouseProperties<T extends NamedRecord> = Pick<
  RowProperties<T>,
  "onMouseDown" | "onMouseUp" | "registerRow"
>;
type RowFocusProperties<T extends NamedRecord> = Pick<
  RowProperties<T>,
  "onFocus" | "onRowBlur" | "onRowKeyDown"
>;

const { placeholderSide } = namedRecordsModule,
  DropPlaceholder = function DropPlaceholder({
    columnCount,
  }: {
    readonly columnCount: number;
  }): JSX.Element {
    return (
      <tr aria-hidden="true" className="table-drop-placeholder-row">
        <td className="table-drop-placeholder-cell" colSpan={columnCount}>
          <span className="table-drop-placeholder-line" />
        </td>
      </tr>
    );
  },
  buildRowStateProperties = function buildRowStateProperties<
    T extends NamedRecord,
  >(properties: NamedRecordBodyRowProperties<T>): RowStateProperties<T> {
    const { drag, editing, focusedId, record } = properties;
    return {
      canReorder: properties.canReorder,
      draftName: editing.draftName,
      extraColumns: properties.extraColumns,
      isBusy: editing.busyId === record.id,
      isDragging: drag.draggedId === record.id,
      isEditing: editing.editingId === record.id,
      isFocused: focusedId === record.id,
      record,
    };
  },
  buildRowDragProperties = function buildRowDragProperties<
    T extends NamedRecord,
  >(properties: NamedRecordBodyRowProperties<T>): RowDragProperties<T> {
    const recordId = properties.record.id;
    return {
      onDragEnd: properties.drag.clearDrag,
      onDragLeave: (event): void => {
        properties.drag.leaveRow(recordId, event);
      },
      onDragOver: (event): void => {
        properties.drag.handleRowDragOver(recordId, event);
      },
      onDragStart: (event): void => {
        properties.drag.beginDrag(recordId, event);
      },
      onDrop: (event): void => {
        properties.drag.handleRowDrop(recordId, event);
      },
    };
  },
  buildRowEditProperties = function buildRowEditProperties<
    T extends NamedRecord,
  >(properties: NamedRecordBodyRowProperties<T>): RowEditProperties<T> {
    const { editing, record } = properties;
    return {
      onBeginEdit: (): void => {
        editing.beginEdit(record);
      },
      onCancelEdit: (): void => {
        editing.cancelEdit({ refocus: true });
      },
      onCommitEdit: (): void => void editing.commitEdit(record),
      onDelete: (): void => void editing.requestDelete(record),
      onDraftNameChange: editing.setDraftName,
      onEditKeyDown: (event): void => {
        editing.handleEditKeyDown(event, record);
      },
      onSetDefault: (): void => void editing.setDefault(record),
    };
  },
  buildRowMouseProperties = function buildRowMouseProperties<
    T extends NamedRecord,
  >(properties: NamedRecordBodyRowProperties<T>): RowMouseProperties<T> {
    const { mouseFocusSuppressRef, record, rowRefs } = properties;
    return {
      onMouseDown: (): void => {
        Reflect.set(mouseFocusSuppressRef, "current", true);
      },
      onMouseUp: (): void => {
        Reflect.set(mouseFocusSuppressRef, "current", false);
      },
      registerRow: (element): void => {
        if (element) {
          rowRefs.current.set(record.id, element);
        } else {
          rowRefs.current.delete(record.id);
        }
      },
    };
  },
  handleBodyRowFocus = function handleBodyRowFocus<T extends NamedRecord>(
    properties: NamedRecordBodyRowProperties<T>,
  ): void {
    Reflect.set(properties.focusedIdRef, "current", properties.record.id);
    if (properties.mouseFocusSuppressRef.current) {
      Reflect.set(properties.mouseFocusSuppressRef, "current", false);
    } else {
      properties.setFocusedId(properties.record.id);
    }
  },
  buildRowFocusProperties = function buildRowFocusProperties<
    T extends NamedRecord,
  >(properties: NamedRecordBodyRowProperties<T>): RowFocusProperties<T> {
    const { editing, record } = properties;
    return {
      onFocus: (): void => {
        handleBodyRowFocus(properties);
      },
      onRowBlur: (event): void => {
        properties.handleRowBlur(record, event);
      },
      onRowKeyDown: (event): void => {
        editing.handleRowKeyDown(event, record);
      },
    };
  },
  buildNamedRecordRowProperties = function buildNamedRecordRowProperties<
    T extends NamedRecord,
  >(properties: NamedRecordBodyRowProperties<T>): RowProperties<T> {
    return {
      ...buildRowStateProperties(properties),
      ...buildRowDragProperties(properties),
      ...buildRowEditProperties(properties),
      ...buildRowMouseProperties(properties),
      ...buildRowFocusProperties(properties),
    };
  },
  NamedRecordBodyRow = function NamedRecordBodyRow<T extends NamedRecord>(
    properties: NamedRecordBodyRowProperties<T>,
  ): JSX.Element {
    const side = placeholderSide(
      properties.drag.dropTarget,
      properties.record.id,
    );
    return (
      <>
        {side === "before" && (
          <DropPlaceholder columnCount={properties.totalColumnCount} />
        )}
        <NamedRecordRow {...buildNamedRecordRowProperties(properties)} />
        {side === "after" && (
          <DropPlaceholder columnCount={properties.totalColumnCount} />
        )}
      </>
    );
  },
  namedRecordsBodyRowModule = {
    DropPlaceholder,
    NamedRecordBodyRow,
  };

export default namedRecordsBodyRowModule;
