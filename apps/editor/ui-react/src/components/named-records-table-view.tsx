import { Fragment, type JSX } from "react";
import namedRecordsModule, {
  type NamedRecord,
  type NamedRecordsColumn,
} from "../lib/named-records";
import NamedRecordRow from "./named-record-row";
import NamedRecordsAddRow from "./named-records-add-row";
import type NamedRecordsTableTypes from "./named-records-table-types";

type NamedRecordsTableGridProperties<T extends NamedRecord> =
  NamedRecordsTableTypes<T>["gridProperties"];

const { placeholderSide, showsEmptyRow } = namedRecordsModule,
  NamedRecordsHeaderRow = function NamedRecordsHeaderRow<
    T extends NamedRecord,
  >({
    canReorder,
    extraColumns,
  }: {
    readonly canReorder: boolean;
    readonly extraColumns: readonly NamedRecordsColumn<T>[];
  }): JSX.Element {
    return (
      <tr>
        {canReorder && <th className="named-records-drag-cell" />}
        <th scope="col">Name</th>
        {extraColumns.map((column) => {
          const returnValue = (
            <th className={column.elementClass} key={column.key} scope="col">
              {column.header}
            </th>
          );
          return returnValue;
        })}
        <th scope="col">Default</th>
        <th scope="col">Actions</th>
      </tr>
    );
  },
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
  NamedRecordsTableBody = function NamedRecordsTableBody<
    T extends NamedRecord,
  >({
    addInputRef,
    canReorder,
    drag,
    editing,
    emptyText,
    extraColumns,
    focusedId,
    focusedIdRef,
    handleRowBlur,
    itemLabel,
    loading,
    mouseFocusSuppressRef,
    records,
    rowRefs,
    setFocusedId,
    totalColumnCount,
  }: NamedRecordsTableGridProperties<T>): JSX.Element {
    return (
      <tbody
        onMouseDown={() => {
          // A press anywhere in the table (drag handle included) records
          // That the coming focus is mouse-driven, so it focuses a row
          // Without claiming the keyboard-cursor highlight.
          Reflect.set(mouseFocusSuppressRef, "current", true);
        }}
        onDragOver={drag.handleBodyDragOver}
        onDrop={drag.handleBodyDrop}
      >
        {records.map((record) => {
          const side = placeholderSide(drag.dropTarget, record.id);

          return (
            <Fragment key={record.id}>
              {side === "before" && (
                <DropPlaceholder columnCount={totalColumnCount} />
              )}
              <NamedRecordRow
                canReorder={canReorder}
                draftName={editing.draftName}
                extraColumns={extraColumns}
                isBusy={editing.busyId === record.id}
                isDragging={drag.draggedId === record.id}
                isEditing={editing.editingId === record.id}
                isFocused={focusedId === record.id}
                onBeginEdit={() => {
                  editing.beginEdit(record);
                }}
                onCancelEdit={() => {
                  editing.cancelEdit({ refocus: true });
                }}
                onCommitEdit={() => void editing.commitEdit(record)}
                onDelete={() => void editing.requestDelete(record)}
                onDraftNameChange={editing.setDraftName}
                onDragEnd={drag.clearDrag}
                onDragLeave={(event) => {
                  drag.leaveRow(record.id, event);
                }}
                onDragOver={(event) => {
                  drag.handleRowDragOver(record.id, event);
                }}
                onDragStart={(event) => {
                  drag.beginDrag(record.id, event);
                }}
                onDrop={(event) => {
                  drag.handleRowDrop(record.id, event);
                }}
                onEditKeyDown={(event) => {
                  editing.handleEditKeyDown(event, record);
                }}
                onFocus={() => {
                  Reflect.set(focusedIdRef, "current", record.id);

                  if (mouseFocusSuppressRef.current) {
                    Reflect.set(mouseFocusSuppressRef, "current", false);
                  } else {
                    setFocusedId(record.id);
                  }
                }}
                onMouseDown={() => {
                  Reflect.set(mouseFocusSuppressRef, "current", true);
                }}
                onMouseUp={() => {
                  Reflect.set(mouseFocusSuppressRef, "current", false);
                }}
                onRowBlur={(event) => {
                  handleRowBlur(record, event);
                }}
                onRowKeyDown={(event) => {
                  editing.handleRowKeyDown(event, record);
                }}
                onSetDefault={() => void editing.setDefault(record)}
                record={record}
                registerRow={(element) => {
                  if (element) {
                    rowRefs.current.set(record.id, element);
                  } else {
                    rowRefs.current.delete(record.id);
                  }
                }}
              />
              {side === "after" && (
                <DropPlaceholder columnCount={totalColumnCount} />
              )}
            </Fragment>
          );
        })}

        {editing.isAdding && (
          <NamedRecordsAddRow
            canReorder={canReorder}
            draftName={editing.draftName}
            extraColumns={extraColumns}
            inputRef={addInputRef}
            itemLabel={itemLabel}
            onCancel={editing.cancelAdd}
            onDraftNameChange={editing.setDraftName}
            onKeyDown={editing.handleAddKeyDown}
            onSave={() => void editing.commitAdd()}
            saving={editing.saving}
          />
        )}

        {showsEmptyRow({
          count: records.length,
          isAdding: editing.isAdding,
          loading,
        }) && (
          <tr className="named-records-empty-row">
            <td className="named-records-empty-cell" colSpan={totalColumnCount}>
              {emptyText}
            </td>
          </tr>
        )}
      </tbody>
    );
  },
  NamedRecordsTableGrid = function NamedRecordsTableGrid<T extends NamedRecord>(
    properties: NamedRecordsTableGridProperties<T>,
  ): JSX.Element {
    return (
      <table className="named-records-table">
        <thead>
          <NamedRecordsHeaderRow
            canReorder={properties.canReorder}
            extraColumns={properties.extraColumns}
          />
        </thead>
        <NamedRecordsTableBody {...properties} />
      </table>
    );
  },
  namedRecordsTableViewModule = {
    NamedRecordsTableGrid,
  };

export default namedRecordsTableViewModule;
