import type { NamedRecord, NamedRecordsColumn } from "../lib/named-records";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";

interface NamedRecordsAddRowProperties<T extends NamedRecord> {
  canReorder: boolean;
  draftName: string;
  extraColumns: NamedRecordsColumn<T>[];
  inputRef: RefObject<HTMLInputElement | null>;
  itemLabel: string;
  onCancel: () => void;
  onDraftNameChange: (name: string) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onSave: () => void;
  saving: boolean;
}

interface NamedRecordsAddActionsProperties {
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
}

/* The row a new record is typed into: the same cells as a saved row, with the
   name field in place and Add/Cancel in the actions cell. */
const NamedRecordsAddActions = function NamedRecordsAddActions({
    onCancel,
    onSave,
    saving,
  }: NamedRecordsAddActionsProperties) {
    return (
      <div className="inline-actions">
        <button
          className="button button-primary"
          disabled={saving}
          onClick={onSave}
          type="button"
        >
          Add
        </button>
        <button
          className="button"
          disabled={saving}
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
      </div>
    );
  },
  NamedRecordsAddRow = function NamedRecordsAddRow<T extends NamedRecord>({
    canReorder,
    draftName,
    extraColumns,
    inputRef,
    itemLabel,
    onCancel,
    onDraftNameChange,
    onKeyDown,
    onSave,
    saving,
  }: NamedRecordsAddRowProperties<T>) {
    return (
      <tr className="named-record-row named-record-row--editing">
        {Boolean(canReorder) && <td className="named-records-drag-cell" />}
        <td className="named-records-name-cell">
          <input
            aria-label={`New ${itemLabel} name`}
            className="named-records-name-input"
            disabled={saving}
            onChange={(event) => onDraftNameChange(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={`New ${itemLabel} name`}
            ref={inputRef}
            value={draftName}
          />
        </td>
        {extraColumns.map((column) => {
          const returnValue = (
            <td className={column.elementClass} key={column.key} />
          );
          return returnValue;
        })}
        <td className="named-records-default-cell" />
        <td className="named-records-actions-cell">
          <NamedRecordsAddActions
            onCancel={onCancel}
            onSave={onSave}
            saving={saving}
          />
        </td>
      </tr>
    );
  };

export default NamedRecordsAddRow;
